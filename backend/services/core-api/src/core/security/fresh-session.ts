/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Step-up (fresh-session) requirement for sensitive actions.
 *
 * A long-lived session stays logged in for months by design (see
 * session-policy.ts). That convenience is only safe because sensitive actions
 * demand recent proof: the session must have been explicitly re-authenticated
 * (password or 2FA verified) within FRESH_SESSION_MS. A stolen year-old token
 * therefore cannot change the password, email, API keys or 2FA by itself.
 *
 * Freshness comes from user_sessions.last_reauthenticated_at — set ONLY by
 * the re-authentication endpoint below, never by ordinary activity. Rows
 * created before migration 0088 have NULL there and are treated as stale
 * (the user re-authenticates once and proceeds).
 */

import { db } from '../db/pool';
import { CryptoEngine } from './crypto';
import { LoginRateLimiter } from './login-rate-limiter';

export const FRESH_SESSION_MS = 15 * 60 * 1000; // 15 minutes
// How long an "alert already queued for this reset" marker stays valid.
const ALERT_DEDUPE_MS = 15 * 60 * 1000;

export type FreshnessReason = 'SESSION_NOT_FOUND' | 'SESSION_STALE' | 'REAUTH_NOT_SUPPORTED';

export interface FreshnessResult {
  ok: boolean;
  reason?: FreshnessReason;
  sessionAgeMs?: number;
}

/** Checks whether a session was explicitly re-authenticated within the window. */
export async function requireFreshSession(sessionId: string | undefined): Promise<FreshnessResult> {
  if (!sessionId) return { ok: false, reason: 'SESSION_NOT_FOUND' };
  let res;
  try {
    res = await db.query(
      'SELECT last_reauthenticated_at FROM user_sessions WHERE id = $1',
      [sessionId]
    );
  } catch (err: any) {
    if (/column .* does not exist/i.test(err?.message || '')) {
      return { ok: false, reason: 'REAUTH_NOT_SUPPORTED' };
    }
    throw err;
  }
  if (res.rows.length === 0) return { ok: false, reason: 'SESSION_NOT_FOUND' };
  const raw = res.rows[0].last_reauthenticated_at;
  if (!raw) return { ok: false, reason: 'SESSION_STALE', sessionAgeMs: 0 };
  const verifiedAt = new Date(raw).getTime();
  const sessionAgeMs = Date.now() - verifiedAt;
  if (!Number.isFinite(verifiedAt) || sessionAgeMs > FRESH_SESSION_MS || sessionAgeMs < 0) {
    return { ok: false, reason: 'SESSION_STALE', sessionAgeMs: Number.isFinite(sessionAgeMs) ? sessionAgeMs : 0 };
  }
  return { ok: true, sessionAgeMs };
}

/**
 * Records a successful re-authentication on the session. Password mode verifies
 * the current password; OTP mode requires a live, unexpired TWO_FACTOR_AUTH
 * code. Both proofs run through the same durable lockout as login/2FA
 * (5 failures lock the account for 15 minutes, keyed by email).
 *
 * Ordering: the session update happens only after the proof check passes, and
 * for OTP the code is claimed last-but-one — before the session write — so a
 * pre-0088 NOT_SUPPORTED answer never burns a valid code.
 */
export async function markReauthenticated(
  sessionId: string,
  proof: { password?: string; otp?: string },
  userId: string,
  email: string,
  ipAddress?: string | null
): Promise<'OK' | 'INVALID_PROOF' | 'NOT_SUPPORTED' | 'LOCKED' | 'SESSION_GONE'> {
  const lockout = await LoginRateLimiter.checkLockout(email, ipAddress);
  if (lockout.locked) return 'LOCKED';

  let claimedOtpId: string | null = null;
  if (proof.password) {
    const userRes = await db.query('SELECT password_hash FROM users WHERE id = $1', [userId]);
    if (userRes.rows.length === 0) return 'INVALID_PROOF';
    const matches = await CryptoEngine.comparePassword(proof.password, userRes.rows[0].password_hash);
    if (!matches) {
      await LoginRateLimiter.recordFailure(email, ipAddress);
      return 'INVALID_PROOF';
    }
  } else if (proof.otp) {
    // Peek first: an invalid code must not consume anything, and a valid code
    // is only burned after the session write below has succeeded.
    const codeHash = CryptoEngine.sha256(proof.otp);
    const peek = await db.query(
      `SELECT id FROM user_otps
       WHERE identifier = $1 AND otp_hash = $2 AND purpose = 'TWO_FACTOR_AUTH'
         AND is_used = FALSE AND expires_at > CURRENT_TIMESTAMP
       ORDER BY created_at DESC LIMIT 1`,
      [email, codeHash]
    );
    if (peek.rows.length === 0) {
      await LoginRateLimiter.recordFailure(email, ipAddress);
      return 'INVALID_PROOF';
    }
    claimedOtpId = peek.rows[0].id;
  } else {
    return 'INVALID_PROOF';
  }

  // Scoped by user so a stale session id can never mark someone else's session.
  let updated;
  try {
    updated = await db.query(
      `UPDATE user_sessions SET last_reauthenticated_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND user_id = $2`,
      [sessionId, userId]
    );
  } catch (err: any) {
    if (/column .* does not exist/i.test(err?.message || '')) return 'NOT_SUPPORTED';
    throw err;
  }
  if (updated.rowCount === 0) return 'SESSION_GONE';

  // Proof accepted only now: burn the OTP so it cannot be replayed.
  if (claimedOtpId) {
    await db.query(
      'UPDATE user_otps SET is_used = TRUE WHERE id = $1 AND is_used = FALSE',
      [claimedOtpId]
    );
  }
  await LoginRateLimiter.recordSuccess(email, ipAddress);
  return 'OK';
}

/**
 * Claims the once-per-reset-window "all devices signed out" email slot.
 * The marker expires after ALERT_DEDUPE_MS, so a later reset alerts again;
 * claiming before sending is atomic, so concurrent resets send one email.
 * Returns false only when the window is already claimed; genuine DB errors
 * propagate so a transient failure never silently drops the alert.
 */
export async function claimPasswordResetAlert(userId: string): Promise<boolean> {
  const since = new Date(Date.now() - ALERT_DEDUPE_MS);
  const res = await db.query(
    `UPDATE users SET password_reset_alert_sent_for = CURRENT_TIMESTAMP
     WHERE id = $1
       AND (password_reset_alert_sent_for IS NULL OR password_reset_alert_sent_for < $2)`,
    [userId, since]
  );
  return res.rowCount === 1;
}

/**
 * Releases a claimed alert slot after a failed send so the next reset retries
 * instead of losing the alert forever. Errors propagate so the caller can log
 * them instead of silently leaving the slot claimed.
 */
export async function releasePasswordResetAlert(userId: string): Promise<void> {
  await db.query(
    'UPDATE users SET password_reset_alert_sent_for = NULL WHERE id = $1',
    [userId]
  );
}
