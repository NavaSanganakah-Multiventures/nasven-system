/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Password Reset Service (Forgot Password & Secure Reset Lifecycle)
 * 100% In-House SHA-256 OTP Verification & Multi-Device Session Invalidation
 */

import { CryptoEngine } from '../../core/security/crypto';
import { db } from '../../core/db/pool';
import { env } from '../../core/config/env';
import { MailerService } from '../../core/email/mailer.service';
import { logger, maskEmail, sanitizeLogError } from '../../core/observability/logger';

/** A 6-digit reset code is only useful to an attacker if guesses are capped. */
const MAX_RESET_OTP_ATTEMPTS = 5;

export class PasswordResetService {
  /**
   * Initiates forgot-password workflow and dispatches verification OTP.
   */
  public static async forgotPassword(email: string) {
    const emailNorm = email.toLowerCase().trim();
    const userRes = await db.query('SELECT id, full_name FROM users WHERE email = $1', [emailNorm]);

    // Return generic message even if email not found to prevent user enumeration
    if (userRes.rows.length === 0) {
      return {
        success: true,
        message: 'If an account exists with this email, a verification code has been dispatched.',
      };
    }

    const otp = CryptoEngine.generateOtp();
    const otpHash = CryptoEngine.sha256(otp);
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes

    // Invalidate prior active password reset OTPs
    await db.query(
      `UPDATE user_otps SET is_used = TRUE
       WHERE identifier = $1 AND purpose = 'PASSWORD_RESET' AND is_used = FALSE`,
      [emailNorm]
    );

    // Save reset OTP
    await db.query(
      `INSERT INTO user_otps (identifier, otp_hash, purpose, expires_at)
       VALUES ($1, $2, 'PASSWORD_RESET', $3)`,
      [emailNorm, otpHash, expiresAt]
    );

    logger.info('auth.password_reset_otp_dispatched', { email: maskEmail(emailNorm) });

    // Send via Central SMTP Mailer (Non-blocking fallback)
    await MailerService.sendPasswordResetEmail(emailNorm, otp).catch((err) => {
      logger.warn('auth.password_reset_mail_failed', {
        email: maskEmail(emailNorm),
        error: sanitizeLogError(err),
      });
    });

    return {
      success: true,
      message: 'If an account exists with this email, a verification code has been dispatched.',
      devOtp: env.NODE_ENV !== 'production' ? otp : undefined,
    };
  }

  /**
   * Validates OTP, hashes new password with Bcrypt, and invalidates all existing user sessions.
   */
  public static async resetPassword(email: string, otp: string, newPass: string) {
    const emailNorm = email.toLowerCase().trim();

    if (!newPass || newPass.length < 8) {
      throw new Error('New password must be at least 8 characters long');
    }

    const userRes = await db.query('SELECT id FROM users WHERE email = $1', [emailNorm]);
    if (userRes.rows.length === 0) {
      throw new Error('Invalid email or expired verification code');
    }
    const userId = userRes.rows[0].id;

    // Claim one attempt against the newest live reset code in a single
    // statement. Incrementing before the comparison means a wrong guess is
    // always counted; the row lock taken by UPDATE serialises parallel guesses.
    const otpHash = CryptoEngine.sha256(otp.trim());
    const otpRes = await db.query(
      `UPDATE user_otps
       SET attempts = attempts + 1
       WHERE id = (
         SELECT id FROM user_otps
         WHERE identifier = $1 AND purpose = 'PASSWORD_RESET'
           AND is_used = FALSE AND expires_at > CURRENT_TIMESTAMP
         ORDER BY created_at DESC
         LIMIT 1
       )
       RETURNING id, otp_hash = $2 AS matched, attempts`,
      [emailNorm, otpHash]
    );

    const otpRow = otpRes.rows[0];
    if (!otpRow) {
      throw new Error('Invalid or expired verification code');
    }

    if (!otpRow.matched) {
      if (Number(otpRow.attempts) >= MAX_RESET_OTP_ATTEMPTS) {
        // Burn the code so even a later correct guess cannot be used.
        await db.query('UPDATE user_otps SET is_used = TRUE WHERE id = $1', [otpRow.id]);
        throw new Error('Too many invalid verification attempts');
      }
      throw new Error('Invalid or expired verification code');
    }

    // Mark OTP as used
    await db.query('UPDATE user_otps SET is_used = TRUE WHERE id = $1', [otpRow.id]);

    // Hash new password with 12-round bcrypt
    const newPasswordHash = await CryptoEngine.hashPassword(newPass);

    // Update password in database
    await db.query(
      `UPDATE users
       SET password_hash = $1, last_password_reset_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
       WHERE id = $2`,
      [newPasswordHash, userId]
    );

    // Invalidate all active user sessions across all devices (Security Standard)
    await db.query('DELETE FROM user_sessions WHERE user_id = $1', [userId]);

    return {
      success: true,
      message: 'Password reset successfully. All previous sessions revoked. Please login with your new password.',
    };
  }
}
