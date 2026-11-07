/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * In-House Sliding Window Rate Limiter & Brute-Force Guard
 * Protects Authentication & 2FA endpoints against credential stuffing and brute force
 */

interface AttemptRecord {
  count: number;
  lockedUntil?: number;
}

export class LoginRateLimiter {
  private static attempts = new Map<string, AttemptRecord>();
  private static readonly MAX_FAILED_ATTEMPTS = 5;
  private static readonly LOCKOUT_DURATION_MS = 15 * 60 * 1000; // 15 minutes
  private static readonly ATTEMPT_WINDOW_MS = 15 * 60 * 1000;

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
    const record = this.attempts.get(key) || { count: 0 };

    record.count += 1;
    if (record.count >= this.MAX_FAILED_ATTEMPTS) {
      record.lockedUntil = now + this.LOCKOUT_DURATION_MS;
      this.attempts.set(key, record);
      return { isNowLocked: true, waitSeconds: Math.ceil(this.LOCKOUT_DURATION_MS / 1000) };
    }

    this.attempts.set(key, record);
    setTimeout(() => {
      const r = this.attempts.get(key);
      if (r && !r.lockedUntil) this.attempts.delete(key);
    }, this.ATTEMPT_WINDOW_MS);

    return { isNowLocked: false };
  }

  public static recordSuccess(identifier: string) {
    this.attempts.delete(identifier.toLowerCase().trim());
  }
}

