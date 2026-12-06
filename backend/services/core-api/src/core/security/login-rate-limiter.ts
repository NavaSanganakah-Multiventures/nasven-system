/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * In-House Sliding Window Rate Limiter & Brute-Force Guard
 * Protects Authentication & 2FA endpoints against credential stuffing and brute force
 *
 * Memory bound: the map is keyed by identifier (email/username), so a distributed
 * attempt that cycles through fresh identifiers would otherwise add one entry per
 * identifier and never remove the locked ones — an unbounded map, i.e. a slow
 * memory exhaustion on a long-running API container. Expired records are now
 * swept lazily (amortised, no timer: Rule 18 keeps time in the scheduler adapter).
 */

interface AttemptRecord {
  count: number;
  lockedUntil?: number;
  /** When the failure window started; used by the lazy sweeper. */
  seenAt: number;
}

export class LoginRateLimiter {
  private static attempts = new Map<string, AttemptRecord>();
  private static readonly MAX_FAILED_ATTEMPTS = 5;
  private static readonly LOCKOUT_DURATION_MS = 15 * 60 * 1000; // 15 minutes
  private static readonly ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
  /** Hard ceiling on tracked identifiers; sweeping keeps us well below it. */
  private static readonly MAX_TRACKED_KEYS = 10_000;
  private static writesSinceSweep = 0;

  public static checkLockout(identifier: string): { locked: boolean; waitSeconds?: number } {
    const key = identifier.toLowerCase().trim();
    const record = this.attempts.get(key);
    if (!record) return { locked: false };

    if (record.lockedUntil && record.lockedUntil > Date.now()) {
      const waitSeconds = Math.ceil((record.lockedUntil - Date.now()) / 1000);
      return { locked: true, waitSeconds };
    }

    if (record.lockedUntil && record.lockedUntil <= Date.now()) {
      this.attempts.delete(key);
      return { locked: false };
    }

    return { locked: false };
  }

  public static recordFailure(identifier: string): { isNowLocked: boolean; waitSeconds?: number } {
    const key = identifier.toLowerCase().trim();
    const now = Date.now();
    const record = this.attempts.get(key) || { count: 0, seenAt: now };

    record.count += 1;
    record.seenAt = now;
    if (record.count >= this.MAX_FAILED_ATTEMPTS) {
      record.lockedUntil = now + this.LOCKOUT_DURATION_MS;
      this.attempts.set(key, record);
      this.sweepIfDue();
      return { isNowLocked: true, waitSeconds: Math.ceil(this.LOCKOUT_DURATION_MS / 1000) };
    }

    this.attempts.set(key, record);
    this.sweepIfDue();

    return { isNowLocked: false };
  }

  public static recordSuccess(identifier: string) {
    this.attempts.delete(identifier.toLowerCase().trim());
  }

  /** Visible for tests: how many identifiers are currently tracked. */
  public static trackedKeyCount(): number {
    return this.attempts.size;
  }

  /**
   * Drops records whose window and lockout have both expired, then enforces the
   * hard ceiling. Runs at most once per 256 writes so the cost stays amortised
   * O(1) per failed attempt, and is forced when the map crosses its ceiling.
   */
  private static sweepIfDue(): void {
    this.writesSinceSweep += 1;
    if (this.writesSinceSweep < 256 && this.attempts.size <= this.MAX_TRACKED_KEYS) return;
    this.writesSinceSweep = 0;
    this.sweep();
  }

  private static sweep(): void {
    const now = Date.now();
    for (const [key, record] of this.attempts) {
      const lockExpired = !record.lockedUntil || record.lockedUntil <= now;
      const windowExpired = now - record.seenAt > this.ATTEMPT_WINDOW_MS;
      if (lockExpired && windowExpired) this.attempts.delete(key);
    }
    if (this.attempts.size <= this.MAX_TRACKED_KEYS) return;

    // Still over the ceiling (a flood of fresh identifiers, each locked). Drop
    // the least recently seen ones so the map stays strictly bounded. This
    // makes the lockout best-effort under a memory-flood attack — the durable
    // controls are the bcrypt cost on real accounts and security_audit_logs.
    const overflow = this.attempts.size - this.MAX_TRACKED_KEYS;
    const oldest = [...this.attempts.entries()]
      .sort((a, b) => a[1].seenAt - b[1].seenAt)
      .slice(0, overflow);
    for (const [key] of oldest) this.attempts.delete(key);
  }
}
