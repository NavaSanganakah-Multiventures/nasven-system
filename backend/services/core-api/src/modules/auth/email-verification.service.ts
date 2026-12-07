/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Email ownership verification for self-registered accounts.
 *
 * Registration used to insert `is_verified = TRUE` without any proof that the
 * person owns the address. That allowed account squatting (and blocked the real
 * owner from registering later). New accounts now start unverified and receive
 * a 6-digit code; login is refused until the code is confirmed.
 */

import { CryptoEngine } from '../../core/security/crypto';
import { db } from '../../core/db/pool';
import { env } from '../../core/config/env';
import { MailerService } from '../../core/email/mailer.service';
import { logger, maskEmail, sanitizeLogError } from '../../core/observability/logger';
import { SecurityAuditService } from './security-audit.service';
import { burnOtp, claimOtpAttempt, MAX_OTP_ATTEMPTS } from './otp-attempts';

const OTP_PURPOSE = 'EMAIL_VERIFY';
const OTP_TTL_MS = 15 * 60 * 1000;
export const VERIFICATION_RESEND_COOLDOWN_MS = 60 * 1000;

export interface VerificationDispatch {
  sent: boolean;
  expiresIn?: string;
  devOtp?: string;
}

export class EmailVerificationService {
  /**
   * Issues (and emails) a fresh verification code. Registration uses this
   * directly; the resend endpoint uses `resend` for the cooldown guard.
   */
  public static async request(
    email: string,
    options: { enforceCooldown?: boolean } = {}
  ): Promise<VerificationDispatch> {
    const emailNorm = email.toLowerCase().trim();
    const userRes = await db.query(
      'SELECT id, is_verified FROM users WHERE email = $1',
      [emailNorm]
    );
    const user = userRes.rows[0];

    // Never tell an anonymous caller whether the address exists.
    if (!user || user.is_verified === true) return { sent: false };

    if (options.enforceCooldown) {
      const lastRes = await db.query(
        `SELECT created_at FROM user_otps
         WHERE identifier = $1 AND purpose = $2 AND is_used = FALSE
         ORDER BY created_at DESC LIMIT 1`,
        [emailNorm, OTP_PURPOSE]
      );
      const last = lastRes.rows[0];
      if (last) {
        const elapsed = Date.now() - new Date(last.created_at).getTime();
        if (elapsed < VERIFICATION_RESEND_COOLDOWN_MS) {
          const waitSeconds = Math.ceil((VERIFICATION_RESEND_COOLDOWN_MS - elapsed) / 1000);
          throw new Error(`Please wait ${waitSeconds} seconds before requesting another code`);
        }
      }
    }

    const otp = CryptoEngine.generateOtp();
    const otpHash = CryptoEngine.sha256(otp);
    const expiresAt = new Date(Date.now() + OTP_TTL_MS);

    await db.query(
      `UPDATE user_otps SET is_used = TRUE
       WHERE identifier = $1 AND purpose = $2 AND is_used = FALSE`,
      [emailNorm, OTP_PURPOSE]
    );
    await db.query(
      `INSERT INTO user_otps (identifier, otp_hash, purpose, expires_at)
       VALUES ($1, $2, $3, $4)`,
      [emailNorm, otpHash, OTP_PURPOSE, expiresAt]
    );

    logger.info('auth.email_verification_otp_dispatched', { email: maskEmail(emailNorm) });

    await MailerService.sendOtpEmail(emailNorm, otp, 'Email Verification').catch((err) => {
      logger.warn('auth.email_verification_mail_failed', {
        email: maskEmail(emailNorm),
        error: sanitizeLogError(err),
      });
    });

    return {
      sent: true,
      expiresIn: '15m',
      devOtp: env.NODE_ENV !== 'production' ? otp : undefined,
    };
  }

  /** Resend endpoint entry point; hides whether the account exists. */
  public static async resend(email: string): Promise<VerificationDispatch> {
    try {
      return await EmailVerificationService.request(email, { enforceCooldown: true });
    } catch (err: any) {
      // A cooldown is actionable and must reach the person.
      if (/wait \d+ seconds/i.test(err?.message || '')) throw err;
      logger.warn('auth.email_verification_resend_failed', { error: sanitizeLogError(err) });
      return { sent: false };
    }
  }

  /** Confirms the code, flips the account to verified, and returns once. */
  public static async verify(email: string, otp: string): Promise<{ verified: true }> {
    const emailNorm = email.toLowerCase().trim();

    const userRes = await db.query('SELECT id, is_verified FROM users WHERE email = $1', [emailNorm]);
    const user = userRes.rows[0];
    if (!user) {
      throw new Error('Invalid or expired verification code');
    }
    if (user.is_verified === true) {
      throw new Error('Email is already verified');
    }

    const claim = await claimOtpAttempt(emailNorm, OTP_PURPOSE, otp);
    if (!claim) {
      throw new Error('Invalid or expired verification code');
    }

    if (!claim.matched) {
      if (claim.attempts >= MAX_OTP_ATTEMPTS) {
        await burnOtp(claim.id);
        throw new Error('Too many invalid verification attempts');
      }
      throw new Error('Invalid or expired verification code');
    }

    await burnOtp(claim.id);
    await db.query(
      'UPDATE users SET is_verified = TRUE, updated_at = CURRENT_TIMESTAMP WHERE id = $1',
      [user.id]
    );

    SecurityAuditService.recordEvent({
      userId: user.id,
      email: emailNorm,
      eventType: 'EMAIL_VERIFIED',
      severity: 'INFO',
    }).catch(() => {});

    return { verified: true };
  }
}
