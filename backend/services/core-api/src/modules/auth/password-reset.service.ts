/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Password Reset Service (Forgot Password & Secure Reset Lifecycle)
 * 100% In-House SHA-256 OTP Verification & Multi-Device Session Invalidation
 *
 * Hardening (security review C1 — unauthenticated account takeover):
 *  - Codes are 8 digits instead of 6 (10^8 keyspace instead of 9*10^4).
 *  - Every verification attempt is counted on the OTP row; after 5 failures the
 *    code is burned and the identifier is locked out, so guessing is bounded.
 *  - Both endpoints are rate limited (per identifier, per IP, per pair) through
 *    the DB-backed LoginRateLimiter.
 *  - OTPs are never written to logs.
 */

import { CryptoEngine } from '../../core/security/crypto';
import { db } from '../../core/db/pool';
import { env } from '../../core/config/env';
import { MailerService } from '../../core/email/mailer.service';
import { LoginRateLimiter } from '../../core/security/login-rate-limiter';
import { SecurityAuditService } from './security-audit.service';

const MAX_OTP_ATTEMPTS = 5;
const GENERIC_OTP_ERROR = 'Invalid or expired verification code';

export class PasswordResetService {
  /**
   * Initiates forgot-password workflow and dispatches verification OTP.
   */
  public static async forgotPassword(
    email: string,
    clientContext?: { ipAddress?: string; userAgent?: string }
  ) {
    const emailNorm = email.toLowerCase().trim();

    // Rate limit code issuance: each call mails a fresh code and resets the
    // window, which previously made the guess window infinitely renewable.
    const issueKeys = [
      `forgot:${emailNorm}`,
      ...(clientContext?.ipAddress ? [`forgot-ip:${clientContext.ipAddress}`] : []),
    ];
    const issueLockout = await LoginRateLimiter.checkLockoutMany(issueKeys);
    if (issueLockout.locked) {
      SecurityAuditService.recordEvent({
        email: emailNorm,
        eventType: 'RATE_LIMIT_LOCKOUT',
        severity: 'CRITICAL',
        ipAddress: clientContext?.ipAddress,
        userAgent: clientContext?.userAgent,
        metadata: { scope: 'forgot-password' },
      }).catch(() => {});
      throw new Error('Too many verification codes requested. Please try again later.');
    }
    await LoginRateLimiter.recordFailureMany(issueKeys);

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

    // Save reset OTP (attempts start at zero)
    await db.query(
      `INSERT INTO user_otps (identifier, otp_hash, purpose, expires_at, attempts)
       VALUES ($1, $2, 'PASSWORD_RESET', $3, 0)`,
      [emailNorm, otpHash, expiresAt]
    );

    // Send via Central SMTP Mailer (Non-blocking fallback)
    await MailerService.sendPasswordResetEmail(emailNorm, otp).catch((err) => {
      console.warn(`[RESET-MAIL-WARN] Failed to send password reset email: ${err.message}`);
    });

    return {
      success: true,
      message: 'If an account exists with this email, a verification code has been dispatched.',
      devOtp: env.NODE_ENV !== 'production' ? otp : undefined,
    };
  }

  /**
   * Verifies the OTP and sets a new password, revoking all sessions on success.
   */
  public static async resetPassword(
    email: string,
    otp: string,
    newPass: string,
    clientContext?: { ipAddress?: string; userAgent?: string }
  ) {
    const emailNorm = email.toLowerCase().trim();

    if (!newPass || newPass.length < 8) {
      throw new Error('New password must be at least 8 characters long');
    }

    const verifyKeys = LoginRateLimiter.keysFor(`reset:${emailNorm}`, clientContext?.ipAddress);

    const lockout = await LoginRateLimiter.checkLockoutMany(verifyKeys);
    if (lockout.locked) {
      SecurityAuditService.recordEvent({
        email: emailNorm,
        eventType: 'RATE_LIMIT_LOCKOUT',
        severity: 'CRITICAL',
        ipAddress: clientContext?.ipAddress,
        userAgent: clientContext?.userAgent,
        metadata: { scope: 'reset-password' },
      }).catch(() => {});
      throw new Error('Too many failed attempts. Please request a new code later.');
    }

    const userRes = await db.query('SELECT id FROM users WHERE email = $1', [emailNorm]);
    if (userRes.rows.length === 0) {
      await LoginRateLimiter.recordFailureMany(verifyKeys);
      throw new Error(GENERIC_OTP_ERROR);
    }
    const userId = userRes.rows[0].id;

    const otpHash = CryptoEngine.sha256(otp.trim());
    const otpRes = await db.query(
      `SELECT id, attempts FROM user_otps
       WHERE identifier = $1 AND otp_hash = $2 AND purpose = 'PASSWORD_RESET'
         AND is_used = FALSE AND expires_at > CURRENT_TIMESTAMP LIMIT 1`,
      [emailNorm, otpHash]
    );

    if (otpRes.rows.length === 0) {
      // Count the miss against every live code for this identifier and burn the
      // code once the attempt budget is exhausted (no unlimited guessing).
      const bumped = await db.query(
        `UPDATE user_otps SET attempts = COALESCE(attempts, 0) + 1
         WHERE identifier = $1 AND purpose = 'PASSWORD_RESET' AND is_used = FALSE
         RETURNING attempts`,
        [emailNorm]
      );
      const attempts = bumped.rows.reduce(
        (max: number, row: any) => Math.max(max, Number(row.attempts) || 0),
        0
      );
      if (attempts >= MAX_OTP_ATTEMPTS) {
        await db.query(
          `UPDATE user_otps SET is_used = TRUE
           WHERE identifier = $1 AND purpose = 'PASSWORD_RESET' AND is_used = FALSE`,
          [emailNorm]
        );
      }
      await LoginRateLimiter.recordFailureMany(verifyKeys);
      SecurityAuditService.recordEvent({
        email: emailNorm,
        eventType: 'PASSWORD_RESET_FAILED',
        severity: 'WARNING',
        ipAddress: clientContext?.ipAddress,
        userAgent: clientContext?.userAgent,
        metadata: { attempts },
      }).catch(() => {});
      throw new Error(GENERIC_OTP_ERROR);
    }

    if (Number(otpRes.rows[0].attempts) >= MAX_OTP_ATTEMPTS) {
      await db.query(`UPDATE user_otps SET is_used = TRUE WHERE id = $1`, [otpRes.rows[0].id]);
      throw new Error(GENERIC_OTP_ERROR);
    }

    // Mark OTP as used
    await db.query('UPDATE user_otps SET is_used = TRUE WHERE id = $1', [otpRes.rows[0].id]);
    await LoginRateLimiter.clearKeys(verifyKeys);
    await LoginRateLimiter.clearKeys([`forgot:${emailNorm}`]);

    // Hash new password with 12-round bcrypt
    const newPasswordHash = await CryptoEngine.hashPassword(newPass);

    // Update password in database
    await db.query(
      `UPDATE users
       SET password_hash = $1, last_password_reset_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
       WHERE id = $2`,
      [newPasswordHash, userId]
    );

    // Revoke all sessions (attacker-held sessions die with the reset)
    await db.query('DELETE FROM user_sessions WHERE user_id = $1', [userId]);

    SecurityAuditService.recordEvent({
      userId,
      email: emailNorm,
      eventType: 'PASSWORD_CHANGED',
      severity: 'CRITICAL',
      ipAddress: clientContext?.ipAddress,
      userAgent: clientContext?.userAgent,
      metadata: { via: 'password_reset_otp' },
    }).catch(() => {});

    return { success: true, message: 'Password reset successfully. Please log in with your new password.' };
  }
}
