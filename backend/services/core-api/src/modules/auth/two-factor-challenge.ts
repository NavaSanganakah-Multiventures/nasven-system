/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Two-factor challenge creation — the email OTP issue + dispatch path.
 *
 * Kept apart from two-factor.service.ts (Rule 12: sub-250 lines) because it
 * is a self-contained unit: mint an OTP, store its hash, sign a short-lived
 * challenge token, mail the code and record the audit event.
 */

import jwt from 'jsonwebtoken';
import { CryptoEngine } from '../../core/security/crypto';
import { db } from '../../core/db/pool';
import { env } from '../../core/config/env';
import { MailerService } from '../../core/email/mailer.service';
import { logger, maskEmail, sanitizeLogError } from '../../core/observability/logger';
import { SecurityAuditService } from './security-audit.service';
import { reportedTwoFactorMethod } from './two-factor-method';

export interface TwoFactorChallengeUser {
  id: string;
  email: string;
  full_name: string;
  two_factor_method?: string | null;
}

export interface TwoFactorChallenge {
  requiresTwoFactor: true;
  twoFactorToken: string;
  method: 'EMAIL_OTP';
  expiresIn: '5m';
  devOtp?: string;
}

/**
 * Generates a two-factor challenge during login.
 *
 * A stale row (e.g. 'TOTP' from before the flow was removed) must not make us
 * report a second factor the user can never complete — we always send an
 * email OTP, so we always report EMAIL_OTP.
 */
export async function issueTwoFactorChallenge(
  user: TwoFactorChallengeUser,
  clientContext?: { ipAddress?: string; userAgent?: string }
): Promise<TwoFactorChallenge> {
  const method = reportedTwoFactorMethod(user.two_factor_method);
  const otp = CryptoEngine.generateOtp();
  const otpHash = CryptoEngine.sha256(otp);
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes

  await db.query(
    `UPDATE user_otps SET is_used = TRUE
      WHERE identifier = $1 AND purpose = 'TWO_FACTOR_AUTH' AND is_used = FALSE`,
    [user.email]
  );
  await db.query(
    `INSERT INTO user_otps (identifier, otp_hash, purpose, expires_at)
     VALUES ($1, $2, 'TWO_FACTOR_AUTH', $3)`,
    [user.email, otpHash, expiresAt]
  );

  // Sign temporary 2FA verification token (5m validity)
  const twoFactorToken = jwt.sign(
    { userId: user.id, email: user.email, purpose: 'two_factor_challenge' },
    env.JWT_ACCESS_SECRET,
    { expiresIn: '5m', issuer: 'nasven-core-api' }
  );

  logger.info('auth.2fa_otp_dispatched', { user_id: user.id, email: maskEmail(user.email) });

  SecurityAuditService.recordEvent({
    userId: user.id,
    email: user.email,
    eventType: '2FA_CHALLENGE',
    severity: 'INFO',
    ipAddress: clientContext?.ipAddress,
    userAgent: clientContext?.userAgent,
  }).catch(() => {});

  // Send via SMTP Mailer (Non-blocking fallback)
  await MailerService.sendOtpEmail(user.email, otp, 'Two-Factor Authentication').catch((err) => {
    logger.warn('auth.2fa_mail_failed', { user_id: user.id, error: sanitizeLogError(err) });
  });

  return {
    requiresTwoFactor: true,
    twoFactorToken,
    method,
    expiresIn: '5m',
    devOtp: env.NODE_ENV !== 'production' ? otp : undefined,
  };
}
