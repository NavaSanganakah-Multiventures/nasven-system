/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Shared one-time-password attempt accounting.
 *
 * Password reset and email verification both use 6-digit codes from
 * `user_otps`. A code is only as strong as its guess cap, so both flows claim
 * one attempt atomically before comparing the hash and burn the code once
 * `MAX_OTP_ATTEMPTS` is reached.
 */

import { CryptoEngine } from '../../core/security/crypto';
import { db } from '../../core/db/pool';

export const MAX_OTP_ATTEMPTS = 5;

export interface OtpClaim {
  id: string;
  matched: boolean;
  attempts: number;
}

/**
 * Increments the attempt counter of the newest live code for
 * (identifier, purpose) and reports whether the supplied code matches.
 *
 * The UPDATE serialises parallel guesses on the same row. The hash comparison
 * happens in SQL, so no timing signal is exposed to the caller.
 */
export async function claimOtpAttempt(
  identifier: string,
  purpose: string,
  otp: string
): Promise<OtpClaim | null> {
  const res = await db.query(
    `UPDATE user_otps
     SET attempts = attempts + 1,
         is_used = CASE WHEN otp_hash = $2 OR attempts + 1 >= $4 THEN TRUE ELSE is_used END
     WHERE id = (
       SELECT id FROM user_otps
       WHERE identifier = $1 AND purpose = $3
         AND is_used = FALSE AND expires_at > CURRENT_TIMESTAMP
       ORDER BY created_at DESC
       LIMIT 1
     )
     RETURNING id, otp_hash = $2 AS matched, attempts`,
    [identifier.toLowerCase().trim(), CryptoEngine.sha256(otp.trim()), purpose, MAX_OTP_ATTEMPTS]
  );

  const row = res.rows[0];
  if (!row) return null;
  return { id: row.id, matched: row.matched === true, attempts: Number(row.attempts) };
}

/** Marks a code unusable so even a later correct guess cannot be replayed. */
export async function burnOtp(id: string): Promise<void> {
  await db.query('UPDATE user_otps SET is_used = TRUE WHERE id = $1', [id]);
}
