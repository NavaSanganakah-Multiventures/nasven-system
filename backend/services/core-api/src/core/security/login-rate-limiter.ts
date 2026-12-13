/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Durable login/2FA brute-force guard.
 *
 * This used to be a process-local `Map`. A restart — or a second API instance —
 * forgot every lockout, so five wrong passwords could be retried forever by
 * cycling instances. Every check now reads and writes `login_attempts`, so the
 * lockout is shared by the whole deployment and survives a deploy.
 *
 * The attempts are keyed by the normalised email, matching the previous
 * behaviour. Successful login/2FA clears the row.
 */

import { db } from '../db/pool';

interface AttemptRow {
  failed_attempts: number;
  locked_until: string | Date | null;
}

export class LoginRateLimiter {
  private static readonly MAX_FAILED_ATTEMPTS = 5;
  // IP spray backstop: much higher than the per-account threshold — many
  // legitimate users share one NAT IP, so 5 would lock out innocent users
  // behind the same address (and broke CI suites sharing 127.0.0.1).
  private static readonly MAX_FAILED_ATTEMPTS_PER_IP = 25;
  private static readonly LOCKOUT_DURATION_MS = 15 * 60 * 1000;
  private static readonly ATTEMPT_WINDOW_MS = 15 * 60 * 1000;

  private static key(identifier: string): string {
    return identifier.toLowerCase().trim();
  }

  private static lockoutFrom(value: string | Date | null | undefined): {
    locked: boolean;
    waitSeconds?: number;
  } {
    if (!value) return { locked: false };
    const remaining = new Date(value).getTime() - Date.now();
    if (remaining <= 0) return { locked: false };
    return { locked: true, waitSeconds: Math.ceil(remaining / 1000) };
  }

  /**
   * Lockout check. When an IP is supplied (login flows), failures are tracked
   * under BOTH the email key and the IP key: a distributed credential-stuffing
   * run against one account still locks by email volume, and one IP spraying
   * many accounts locks by IP volume. Callers without an IP keep the legacy
   * single-key behaviour.
   */
  public static async checkLockout(
    identifier: string,
    ipAddress?: string | null
  ): Promise<{ locked: boolean; waitSeconds?: number }> {
    let locked = false;
    let waitSeconds: number | undefined;
    for (const { key } of LoginRateLimiter.keys(identifier, ipAddress)) {
      const res = await db.query<{ locked_until: string | null }>(
        'SELECT locked_until FROM login_attempts WHERE identifier = $1',
        [key]
      );
      const r = LoginRateLimiter.lockoutFrom(res.rows[0]?.locked_until);
      if (r.locked && (!waitSeconds || (r.waitSeconds || 0) > waitSeconds)) {
        locked = true;
        waitSeconds = r.waitSeconds;
      }
    }
    return locked ? { locked: true, waitSeconds } : { locked: false };
  }

  private static keys(
    identifier: string,
    ipAddress?: string | null
  ): Array<{ key: string; maxAttempts: number }> {
    if (!ipAddress) return [{ key: LoginRateLimiter.key(identifier), maxAttempts: LoginRateLimiter.MAX_FAILED_ATTEMPTS }];
    return [
      { key: `e:${LoginRateLimiter.key(identifier)}`, maxAttempts: LoginRateLimiter.MAX_FAILED_ATTEMPTS },
      { key: `i:${LoginRateLimiter.key(ipAddress)}`, maxAttempts: LoginRateLimiter.MAX_FAILED_ATTEMPTS_PER_IP },
    ];
  }

  public static async recordFailure(
    identifier: string,
    ipAddress?: string | null
  ): Promise<{ isNowLocked: boolean; waitSeconds?: number }> {
    let result: { isNowLocked: boolean; waitSeconds?: number } = { isNowLocked: false };
    for (const { key, maxAttempts } of LoginRateLimiter.keys(identifier, ipAddress)) {
      const r = await LoginRateLimiter.recordFailureForKey(key, maxAttempts);
      if (r.isNowLocked && (!result.waitSeconds || (r.waitSeconds || 0) > (result.waitSeconds || 0))) {
        result = r;
      }
    }
    return result;
  }

  private static async recordFailureForKey(
    oneKey: string,
    maxAttempts: number
  ): Promise<{ isNowLocked: boolean; waitSeconds?: number }> {
    const res = await db.query<AttemptRow>(
      `INSERT INTO login_attempts (identifier, failed_attempts, locked_until, last_attempt_at)
       VALUES ($1, 1, NULL, NOW())
       ON CONFLICT (identifier) DO UPDATE SET
         failed_attempts = CASE
           WHEN login_attempts.locked_until IS NOT NULL AND login_attempts.locked_until > NOW()
             THEN login_attempts.failed_attempts
           WHEN login_attempts.locked_until IS NOT NULL AND login_attempts.locked_until <= NOW()
             THEN 1
           WHEN login_attempts.last_attempt_at < NOW() - ($2 || ' milliseconds')::interval
             THEN 1
           ELSE login_attempts.failed_attempts + 1
         END,
         locked_until = CASE
           WHEN login_attempts.locked_until IS NOT NULL AND login_attempts.locked_until > NOW()
             THEN login_attempts.locked_until
           WHEN (
             CASE
               WHEN login_attempts.locked_until IS NOT NULL AND login_attempts.locked_until <= NOW()
                 THEN 1
               WHEN login_attempts.last_attempt_at < NOW() - ($2 || ' milliseconds')::interval
                 THEN 1
               ELSE login_attempts.failed_attempts + 1
             END
           ) >= $3 THEN NOW() + ($4 || ' milliseconds')::interval
           ELSE NULL
         END,
         last_attempt_at = NOW()
       RETURNING failed_attempts, locked_until`,
      [
        oneKey,
        String(LoginRateLimiter.ATTEMPT_WINDOW_MS),
        maxAttempts,
        String(LoginRateLimiter.LOCKOUT_DURATION_MS),
      ]
    );

    const { locked, waitSeconds } = LoginRateLimiter.lockoutFrom(res.rows[0]?.locked_until);
    return locked ? { isNowLocked: true, waitSeconds } : { isNowLocked: false };
  }

  public static async recordSuccess(identifier: string, ipAddress?: string | null): Promise<void> {
    // A proven credential from this IP resets both counters: the 25-strike IP
    // backstop exists to stop spraying, and legitimate users behind a shared
    // NAT must not stay locked out because of other people's failures from
    // the same address. The per-account 5-strike lock remains the primary
    // brute-force control and is cleared only by its owner's success.
    for (const { key } of LoginRateLimiter.keys(identifier, ipAddress)) {
      await db.query('DELETE FROM login_attempts WHERE identifier = $1', [key]).catch(() => {});
    }
  }
}
