/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * In-House Sliding Window Rate Limiter & Brute-Force Guard
 *
 * This guard is process-local. Deployments with multiple API instances must
 * also enforce a shared rate limit at the gateway or in a shared data store.
 */

interface AttemptRecord {
  failuresAt: number[];
  lockedUntil?: number;
}

export class LoginRateLimiter {
  private static attempts = new Map<string, AttemptRecord>();
  private static readonly MAX_FAILED_ATTEMPTS = 5;
  private static readonly LOCKOUT_DURATION_MS = 15 * 60 * 1000;
  private static readonly ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
  private static readonly MAX_TRACKED_IDENTIFIERS = 10_000;

  private static normalize(identifier: string): string {
    return identifier.toLowerCase().trim();
  }

  private static recentFailures(record: AttemptRecord, now: number): number[] {
    return record.failuresAt.filter(
      (timestamp) => timestamp <= now && now - timestamp < this.ATTEMPT_WINDOW_MS
    );
  }

  private static pruneExpired(now: number): void {
    for (const [key, record] of this.attempts.entries()) {
      if (record.lockedUntil !== undefined) {
        if (record.lockedUntil <= now) this.attempts.delete(key);
        continue;
      }

      record.failuresAt = this.recentFailures(record, now);
      if (record.failuresAt.length === 0) this.attempts.delete(key);
    }
  }

  private static store(key: string, record: AttemptRecord, now: number): void {
    this.attempts.delete(key);
    this.attempts.set(key, record);

    if (this.attempts.size > this.MAX_TRACKED_IDENTIFIERS) {
      this.pruneExpired(now);
      while (this.attempts.size > this.MAX_TRACKED_IDENTIFIERS) {
        const oldestKey = this.attempts.keys().next().value as string | undefined;
        if (oldestKey === undefined) break;
        this.attempts.delete(oldestKey);
      }
    }
  }

  public static checkLockout(identifier: string): { locked: boolean; waitSeconds?: number } {
    const key = this.normalize(identifier);
    const record = this.attempts.get(key);
    if (!record) return { locked: false };

    const now = Date.now();
    if (record.lockedUntil !== undefined) {
      if (record.lockedUntil > now) {
        return {
          locked: true,
          waitSeconds: Math.ceil((record.lockedUntil - now) / 1000),
        };
      }
      this.attempts.delete(key);
      return { locked: false };
    }

    record.failuresAt = this.recentFailures(record, now);
    if (record.failuresAt.length === 0) {
      this.attempts.delete(key);
    }
    return { locked: false };
  }

  public static recordFailure(identifier: string): { isNowLocked: boolean; waitSeconds?: number } {
    const key = this.normalize(identifier);
    const now = Date.now();
    const current = this.attempts.get(key);

    if (current?.lockedUntil !== undefined && current.lockedUntil > now) {
      return {
        isNowLocked: true,
        waitSeconds: Math.ceil((current.lockedUntil - now) / 1000),
      };
    }

    const failuresAt =
      current && current.lockedUntil === undefined
        ? this.recentFailures(current, now)
        : [];
    failuresAt.push(now);

    const isNowLocked = failuresAt.length >= this.MAX_FAILED_ATTEMPTS;
    const record: AttemptRecord = {
      failuresAt,
      ...(isNowLocked ? { lockedUntil: now + this.LOCKOUT_DURATION_MS } : {}),
    };
    this.store(key, record, now);

    return {
      isNowLocked,
      ...(isNowLocked ? { waitSeconds: Math.ceil(this.LOCKOUT_DURATION_MS / 1000) } : {}),
    };
  }

  public static recordSuccess(identifier: string): void {
    this.attempts.delete(this.normalize(identifier));
  }
}
