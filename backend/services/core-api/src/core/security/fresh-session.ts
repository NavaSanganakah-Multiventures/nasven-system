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

export const FRESH_SESSION_MS = 15 * 60 * 1000; // 15 minutes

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
      'SELECT last_reauthenticated_at, created_at FROM user_sessions WHERE id = $1',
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
 * the current password; OTP mode is accepted only when a live, unexpired
 * TWO_FACTOR_AUTH OTP matches (the same claim the 2FA login flow uses).
 */
export async function markReauthenticated(
  sessionId: string,
  proof: { password?: string; otp?: string },
  userId: string,
  email: string
): Promise<'OK' | 'INVALID_PROOF' | 'NOT_SUPPORTED'> {
  if (proof.password) {
    const userRes = await db.query('SELECT password_hash FROM users WHERE id = $1', [userId]);
    if (userRes.rows.length === 0) return 'INVALID_PROOF';
    const matches = await CryptoEngine.comparePassword(proof.password, userRes.rows[0].password_hash);
    if (!matches) return 'INVALID_PROOF';
  } else if (proof.otp) {
    const codeHash = CryptoEngine.sha256(proof.otp);
    const claimed = await db.query(
      `UPDATE user_otps SET is_used = TRUE
       WHERE id = (
         SELECT id FROM user_otps
         WHERE identifier = $1 AND otp_hash = $2 AND purpose = 'TWO_FACTOR_AUTH'
           AND is_used = FALSE AND expires_at > CURRENT_TIMESTAMP
         ORDER BY created_at DESC LIMIT 1
       ) AND is_used = FALSE
       RETURNING id`,
      [email, codeHash]
    );
    if (claimed.rows.length === 0) return 'INVALID_PROOF';
  } else {
    return 'INVALID_PROOF';
  }

  try {
    await db.query(
      'UPDATE user_sessions SET last_reauthenticated_at = CURRENT_TIMESTAMP WHERE id = $1',
      [sessionId]
    );
  } catch (err: any) {
    if (/column .* does not exist/i.test(err?.message || '')) return 'NOT_SUPPORTED';
    throw err;
  }
  return 'OK';
}
