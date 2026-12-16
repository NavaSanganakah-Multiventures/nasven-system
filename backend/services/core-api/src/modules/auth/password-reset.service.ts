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
import { burnOtp, claimOtpAttempt, MAX_OTP_ATTEMPTS } from './otp-attempts';
import { SecurityAuditService } from './security-audit.service';
import { claimPasswordResetAlert, releasePasswordResetAlert } from '../../core/security/fresh-session';
import { LoginRateLimiter } from '../../core/security/login-rate-limiter';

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

    // Anti-guessing bound: the per-code attempt cap alone resets whenever a
    // fresh code is issued, so reissue itself is capped per identifier per
    // hour (generic response, no enumeration signal).
    const hourCount = await db.query(
      `SELECT COUNT(*)::int AS c FROM user_otps
       WHERE identifier = $1 AND purpose = 'PASSWORD_RESET'
         AND created_at > CURRENT_TIMESTAMP - INTERVAL '1 hour'`,
      [emailNorm]
    );
    if (Number(hourCount.rows[0]?.c || 0) >= 5) {
      logger.warn('auth.password_reset_issue_capped', { email: maskEmail(emailNorm) });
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

    // Claim one attempt against the newest live reset code. A wrong guess is
    // always counted; reaching the cap burns the code.
    const claim = await claimOtpAttempt(emailNorm, 'PASSWORD_RESET', otp);
    if (!claim) {
      throw new Error('Invalid or expired verification code');
    }

    if (!claim.matched) {
      // Identifier-scoped budget (durable limiter): survives code reissue, so
      // cycling forgot-password cannot reset the guess counter.
      await LoginRateLimiter.recordFailure(emailNorm).catch(() => {});
      if (claim.attempts >= MAX_OTP_ATTEMPTS) {
        await burnOtp(claim.id);
        throw new Error('Too many invalid verification attempts');
      }
      throw new Error('Invalid or expired verification code');
    }

    // Even a correct guess is refused while the identifier is locked out.
    // No fail-open catch: a limiter DB error fails the reset closed (the
    // per-code claim above has already been counted either way).
    const lockout = await LoginRateLimiter.checkLockout(emailNorm);
    if (lockout.locked) {
      throw new Error('Too many invalid verification attempts');
    }

    // Mark OTP as used
    await burnOtp(claim.id);
    await LoginRateLimiter.recordSuccess(emailNorm).catch(() => {});

    // Hash new password with 12-round bcrypt
    const newPasswordHash = await CryptoEngine.hashPassword(newPass);

    // Update password in database
    try {
      await db.query(
        `UPDATE users
         SET password_hash = $1, last_password_reset_at = CURRENT_TIMESTAMP,
             password_changed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
         WHERE id = $2`,
        [newPasswordHash, userId]
      );
    } catch (err: any) {
      if (!/column .* does not exist/i.test(err?.message || '')) throw err;
      await db.query(
        `UPDATE users SET password_hash = $1, last_password_reset_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
        [newPasswordHash, userId]
      );
    }

    // Revoke every session on every device, and remember how many died so the
    // owner gets exactly one alert ("all devices signed out") even if they
    // reset twice in quick succession.
    const revoked = await db.query('DELETE FROM user_sessions WHERE user_id = $1 RETURNING id', [userId]);
    const revokedCount = revoked.rows.length;
    const emailRes = await db.query('SELECT email FROM users WHERE id = $1', [userId]);
    const ownerEmail = emailRes.rows[0]?.email || emailNorm;

    await SecurityAuditService.recordEvent({
      userId,
      email: ownerEmail,
      eventType: 'PASSWORD_RESET_ALL_DEVICES',
      severity: 'WARNING',
      metadata: { revokedCount },
    }).catch(() => {});

    if (revokedCount > 0 && ownerEmail) {
      // Atomic claim first, send second; a failed send releases the slot so
      // the alert is retried on the next reset instead of lost forever.
      // DB errors propagate to the failure logging below, never swallowed.
      try {
        if (await claimPasswordResetAlert(userId)) {
          try {
            await MailerService.sendSecurityAlertEmail(ownerEmail, 'Password was reset — all devices signed out', {
              time: new Date().toLocaleString('hi-IN'),
            });
          } catch (err: any) {
            logger.warn('auth.password_reset_alert_failed', {
              user_id: userId,
              error: sanitizeLogError(err),
            });
            await releasePasswordResetAlert(userId).catch((releaseErr: any) =>
              logger.error('auth.password_reset_alert_release_failed', {
                user_id: userId,
                error: sanitizeLogError(releaseErr),
              })
            );
          }
        }
      } catch (err: any) {
        logger.error('auth.password_reset_alert_claim_failed', {
          user_id: userId,
          error: sanitizeLogError(err),
        });
      }
    }

    return {
      success: true,
      message: 'Password reset successfully. All previous sessions revoked. Please login with your new password.',
    };
  }
}
