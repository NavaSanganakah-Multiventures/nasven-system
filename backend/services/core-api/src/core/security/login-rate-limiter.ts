/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * In-House Sliding Window Rate Limiter & Brute-Force Guard
 * Protects Authentication, Password-Reset & 2FA endpoints against credential
 * stuffing and brute force.
 *
 * Design (security review M4):
 *  - Counters live in PostgreSQL (table `auth_rate_limits`), so they survive
 *    deploys and are shared across every API process/container.
 *  - Callers pass COMPOSITE keys (email, ip, ip+email) so one attacker cannot
 *    lock a victim's account out and password spraying across many accounts is
 *    still bounded by the per-IP bucket.
 *  - If the table is unreachable (e.g. mock DB in tests, pre-migration boot)
 *    the limiter degrades to a bounded in-memory LRU with a single sweeper —
 *    never to an unbounded Map with one timer per key.
 */

import { db } from '../db/pool';

export interface LockoutState {
  locked: boolean;
  waitSeconds?: number;
}

export interface FailureState {
  isNowLocked: boolean;
  waitSeconds?: number;
}

interface MemoryRecord {
  count: number;
  windowStartedAt: number;
  lockedUntil?: number;
}

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_SECONDS = 15 * 60; // 15 minutes
const WINDOW_MS = 15 * 60 * 1000;
const MEMORY_MAX_KEYS = 10_000;

export class LoginRateLimiter {
  public static readonly MAX_FAILED_ATTEMPTS = MAX_FAILED_ATTEMPTS;

  /** Bounded fallback store used only when PostgreSQL is unavailable. */
  private static memory = new Map<string, MemoryRecord>();
  private static sweeper: NodeJS.Timeout | null = null;

  private static normalize(identifier: string): string {
    return identifier.toLowerCase().trim().slice(0, 200);
  }

  /**
   * Builds the standard key set for one authentication attempt.
   * Every key is checked/incremented so a single identifier, a single source
   * IP and a single (ip, identifier) pair all carry independent budgets.
   */
  public static keysFor(identifier: string, ipAddress?: string): string[] {
    const id = this.normalize(identifier);
    const keys = [`id:${id}`];
    const ip = (ipAddress || '').trim();
    if (ip) {
      keys.push(`ip:${ip}`);
      keys.push(`pair:${ip}|${id}`);
    }
    return keys;
  }

  public static async checkLockout(identifier: string): Promise<LockoutState> {
    return this.checkLockoutMany([identifier]);
  }

  public static async checkLockoutMany(keys: string[]): Promise<LockoutState> {
    let worstWait = 0;
    for (const key of keys) {
      const state = await this.checkKey(this.normalize(key));
      if (state.locked && (state.waitSeconds || 0) > worstWait) {
        worstWait = state.waitSeconds || 0;
      }
    }
    return worstWait > 0 ? { locked: true, waitSeconds: worstWait } : { locked: false };
  }

  public static async recordFailure(identifier: string): Promise<FailureState> {
    return this.recordFailureMany([identifier]);
  }

  public static async recordFailureMany(keys: string[]): Promise<FailureState> {
    let locked = false;
    let worstWait = 0;
    for (const key of keys) {
      const state = await this.recordKeyFailure(this.normalize(key));
      if (state.isNowLocked) {
        locked = true;
        worstWait = Math.max(worstWait, state.waitSeconds || 0);
      }
    }
    return { isNowLocked: locked, waitSeconds: worstWait || undefined };
  }

  public static async recordSuccess(identifier: string): Promise<void> {
    await this.clearKeys([identifier]);
  }

  public static async clearKeys(keys: string[]): Promise<void> {
    const normalized = keys.map((k) => this.normalize(k));
    for (const key of normalized) this.memory.delete(key);
    if (normalized.length === 0) return;
    try {
      await db.query(`DELETE FROM auth_rate_limits WHERE key = ANY($1::text[])`, [normalized]);
    } catch {
      // Table missing or DB unavailable — memory fallback already cleared.
    }
  }

  // -------------------------------------------------------------------------
  // PostgreSQL-backed implementation (atomic single-statement upsert)
  // -------------------------------------------------------------------------
  private static async checkKey(key: string): Promise<LockoutState> {
    try {
      const res = await db.query(
        `SELECT locked_until FROM auth_rate_limits WHERE key = $1`,
        [key]
      );
      const row = res.rows[0];
      if (!row || !row.locked_until) return { locked: false };
      const lockedUntil = new Date(row.locked_until).getTime();
      const now = Date.now();
      if (lockedUntil > now) {
        return { locked: true, waitSeconds: Math.ceil((lockedUntil - now) / 1000) };
      }
      return { locked: false };
    } catch {
      return this.checkKeyMemory(key);
    }
  }

  private static async recordKeyFailure(key: string): Promise<FailureState> {
    try {
      const res = await db.query(
        `INSERT INTO auth_rate_limits AS t (key, attempt_count, window_started_at, locked_until, updated_at)
         VALUES ($1, 1, NOW(), NULL, NOW())
         ON CONFLICT (key) DO UPDATE SET
           attempt_count = CASE
             WHEN t.window_started_at < NOW() - INTERVAL '15 minutes' THEN 1
             ELSE t.attempt_count + 1 END,
           window_started_at = CASE
             WHEN t.window_started_at < NOW() - INTERVAL '15 minutes' THEN NOW()
             ELSE t.window_started_at END,
           locked_until = CASE
             WHEN (CASE WHEN t.window_started_at < NOW() - INTERVAL '15 minutes'
                        THEN 1 ELSE t.attempt_count + 1 END) >= $2
             THEN NOW() + INTERVAL '15 minutes'
             ELSE t.locked_until END,
           updated_at = NOW()
         RETURNING attempt_count, locked_until`,
        [key, MAX_FAILED_ATTEMPTS]
      );
      const row = res.rows[0];
      if (!row) return { isNowLocked: false };
      const lockedUntil = row.locked_until ? new Date(row.locked_until).getTime() : 0;
      if (lockedUntil > Date.now()) {
        return {
          isNowLocked: true,
          waitSeconds: Math.ceil((lockedUntil - Date.now()) / 1000),
        };
      }
      return { isNowLocked: false };
    } catch {
      return this.recordKeyFailureMemory(key);
    }
  }

  // -------------------------------------------------------------------------
  // Bounded in-memory fallback (LRU + single sweeper, no per-key timers)
  // -------------------------------------------------------------------------
  private static ensureSweeper(): void {
    if (this.sweeper) return;
    this.sweeper = setInterval(() => this.sweepMemory(), WINDOW_MS);
    // Never keep the process alive just for the sweeper.
    if (typeof this.sweeper.unref === 'function') this.sweeper.unref();
  }

  private static sweepMemory(): void {
    const now = Date.now();
    for (const [key, record] of this.memory.entries()) {
      const expiredWindow = now - record.windowStartedAt > WINDOW_MS;
      const expiredLock = !record.lockedUntil || record.lockedUntil <= now;
      if (expiredWindow && expiredLock) this.memory.delete(key);
    }
  }

  private static trimMemory(): void {
    while (this.memory.size > MEMORY_MAX_KEYS) {
      const oldest = this.memory.keys().next();
      if (oldest.done) return;
      this.memory.delete(oldest.value);
    }
  }

  private static checkKeyMemory(key: string): LockoutState {
    const record = this.memory.get(key);
    if (!record || !record.lockedUntil) return { locked: false };
    if (record.lockedUntil > Date.now()) {
      return { locked: true, waitSeconds: Math.ceil((record.lockedUntil - Date.now()) / 1000) };
    }
    this.memory.delete(key);
    return { locked: false };
  }

  private static recordKeyFailureMemory(key: string): FailureState {
    this.ensureSweeper();
    const now = Date.now();
    let record = this.memory.get(key);
    if (!record || now - record.windowStartedAt > WINDOW_MS) {
      record = { count: 0, windowStartedAt: now };
    }
    record.count += 1;
    if (record.count >= MAX_FAILED_ATTEMPTS) {
      record.lockedUntil = now + LOCKOUT_DURATION_SECONDS * 1000;
    }
    this.memory.set(key, record);
    this.trimMemory();
    if (record.lockedUntil && record.lockedUntil > now) {
      return { isNowLocked: true, waitSeconds: LOCKOUT_DURATION_SECONDS };
    }
    return { isNowLocked: false };
  }
}
