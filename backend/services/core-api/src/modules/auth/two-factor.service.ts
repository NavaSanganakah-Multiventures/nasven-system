/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Two-Factor Authentication (2FA) Service
 * 100% In-House Engine: Email OTP (TOTP is rejected until fully implemented)
 */

import jwt from 'jsonwebtoken';
import { CryptoEngine } from '../../core/security/crypto';
import { db } from '../../core/db/pool';
import { env } from '../../core/config/env';
import { MailerService } from '../../core/email/mailer.service';
import { LoginRateLimiter } from '../../core/security/login-rate-limiter';
import { logger, maskEmail, sanitizeLogError } from '../../core/observability/logger';
import { SecurityAuditService } from './security-audit.service';
import { insertUserSession } from './org-resolution.helper';
import { AdminAccessError, assertSuperAdminUser } from './admin-access';
import { resolveTwoFactorMethod } from './two-factor-method';

export class TwoFactorService {
  /**
   * Generates a two-factor challenge during login.
   */
  public static async generateChallenge(
    user: { id: string; email: string; full_name: string; two_factor_method?: string | null },
    clientContext?: { ipAddress?: string; userAgent?: string }
  ) {
    const method = resolveTwoFactorMethod(user.two_factor_method);
    const otp = CryptoEngine.generateOtp();
    const otpHash = CryptoEngine.sha256(otp);
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes

    await db.query(`UPDATE user_otps SET is_used = TRUE WHERE identifier = $1 AND purpose = 'TWO_FACTOR_AUTH' AND is_used = FALSE`, [user.email]);
    await db.query(`INSERT INTO user_otps (identifier, otp_hash, purpose, expires_at) VALUES ($1, $2, 'TWO_FACTOR_AUTH', $3)`, [user.email, otpHash, expiresAt]);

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

  /**
   * Verifies the 2FA code and issues the full session tokens.
   */
  public static async verifyTwoFactor(
    twoFactorToken: string,
    code: string,
    clientContext?: { ipAddress?: string; userAgent?: string },
    requireSuperAdmin = false
  ) {
    let payload: any;
    try {
      payload = jwt.verify(twoFactorToken, env.JWT_ACCESS_SECRET, {
        issuer: 'nasven-core-api',
      });
    } catch {
      throw new Error('Invalid or expired 2FA token');
    }

    if (payload.purpose !== 'two_factor_challenge') {
      throw new Error('Invalid token purpose');
    }

    const lockout = LoginRateLimiter.checkLockout(payload.email);
    if (lockout.locked) {
      throw new Error(`अत्यधिक असफल प्रयास। सुरक्षा कारणों से यह खाता ${lockout.waitSeconds} सेकंड के लिए अवरुद्ध है।`);
    }

    const codeHash = CryptoEngine.sha256(code);
    const otpRes = await db.query(
      `SELECT * FROM user_otps
       WHERE identifier = $1 AND otp_hash = $2 AND purpose = 'TWO_FACTOR_AUTH'
         AND is_used = FALSE AND expires_at > CURRENT_TIMESTAMP
       ORDER BY created_at DESC LIMIT 1`,
      [payload.email, codeHash]
    );

    if (otpRes.rows.length === 0) {
      const lockRes = LoginRateLimiter.recordFailure(payload.email);
      SecurityAuditService.recordEvent({ userId: payload.userId, email: payload.email, eventType: '2FA_FAILED', severity: 'WARNING', ipAddress: clientContext?.ipAddress, userAgent: clientContext?.userAgent }).catch(() => {});
      if (lockRes.isNowLocked) {
        throw new Error(`अमान्य OTP कोड। 5 असफल प्रयासों के कारण खाता 15 मिनट के लिए अवरुद्ध कर दिया गया है।`);
      }
      throw new Error('Invalid or expired OTP code');
    }

    LoginRateLimiter.recordSuccess(payload.email);

    // Mark OTP as used
    await db.query('UPDATE user_otps SET is_used = TRUE WHERE id = $1', [otpRes.rows[0].id]);

    // Fetch user and active org details
    const userRes = await db.query(
      `SELECT u.id, u.email, u.full_name, u.is_superadmin, u.last_active_org_id, m.org_id, m.role, m.permissions
       FROM users u LEFT JOIN organization_members m ON u.id = m.user_id AND m.is_active = TRUE
       WHERE u.id = $1 ORDER BY (m.role = 'OWNER') DESC, (m.role = 'ADMIN') DESC, m.joined_at ASC LIMIT 1`,
      [payload.userId]
    );

    if (userRes.rows.length === 0) {
      throw new Error('User account not found');
    }

    const user = userRes.rows[0];
    if (requireSuperAdmin && !user.is_superadmin) throw new AdminAccessError();
    const orgId = user.org_id || '00000000-0000-0000-0000-000000000000';
    const isSuperAdmin = Boolean(user.is_superadmin);
    const role = user.role || (isSuperAdmin ? 'OWNER' : 'MEMBER');
    const permissions = user.permissions || (isSuperAdmin ? ['*'] : ['lms:read']);

    // Issue Full Access Token (15m) & Long-Lived Refresh Token (30d) with Superadmin Claim
    const rawRefreshToken = CryptoEngine.generateSecureToken(32);
    const refreshHash = CryptoEngine.sha256(rawRefreshToken);
    const refreshExpiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000);
    const sessionId = await insertUserSession(user.id, refreshHash, refreshExpiresAt, clientContext);

    const accessToken = CryptoEngine.signAccessToken({
      userId: user.id,
      email: user.email,
      sessionId,
      orgId,
      role,
      permissions,
      isSuperAdmin,
    });

    SecurityAuditService.recordEvent({
      userId: user.id,
      orgId,
      email: user.email,
      eventType: '2FA_VERIFIED',
      severity: 'INFO',
      ipAddress: clientContext?.ipAddress,
      userAgent: clientContext?.userAgent,
    }).catch(() => {});

    return {
      user: {
        id: user.id,
        email: user.email,
        fullName: user.full_name,
        orgId,
        role,
        isSuperAdmin,
      },
      tokens: {
        accessToken,
        refreshToken: rawRefreshToken,
        expiresIn: '2h',
      },
    };
  }

  /**
   * Resends a fresh two-factor OTP with 45s rate-limit cooldown.
   */
  public static async resendTwoFactor(twoFactorToken: string, requireSuperAdmin = false) {
    let payload: any;
    try {
      payload = jwt.verify(twoFactorToken, env.JWT_ACCESS_SECRET, {
        issuer: 'nasven-core-api',
      });
    } catch {
      throw new Error('Invalid or expired 2FA token');
    }

    if (payload.purpose !== 'two_factor_challenge') {
      throw new Error('Invalid token purpose');
    }

    if (requireSuperAdmin) await assertSuperAdminUser(payload.userId);

    const recentRes = await db.query(
      `SELECT created_at FROM user_otps
       WHERE identifier = $1 AND purpose = 'TWO_FACTOR_AUTH'
       ORDER BY created_at DESC LIMIT 1`,
      [payload.email]
    );
    if (recentRes.rows.length > 0) {
      const elapsedMs = Date.now() - new Date(recentRes.rows[0].created_at).getTime();
      if (elapsedMs < 45 * 1000) {
        const waitSec = Math.ceil((45 * 1000 - elapsedMs) / 1000);
        throw new Error(`कृपया पुनः OTP भेजने से पहले ${waitSec} सेकंड प्रतीक्षा करें।`);
      }
    }

    const otp = CryptoEngine.generateOtp();
    const otpHash = CryptoEngine.sha256(otp);
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    await db.query(`UPDATE user_otps SET is_used = TRUE WHERE identifier = $1 AND purpose = 'TWO_FACTOR_AUTH' AND is_used = FALSE`, [payload.email]);
    await db.query(`INSERT INTO user_otps (identifier, otp_hash, purpose, expires_at) VALUES ($1, $2, 'TWO_FACTOR_AUTH', $3)`, [payload.email, otpHash, expiresAt]);

    logger.info('auth.2fa_otp_resent', { user_id: payload.userId, email: maskEmail(payload.email) });

    await MailerService.sendOtpEmail(payload.email, otp, 'Two-Factor Authentication').catch((err) => {
      logger.warn('auth.2fa_resend_mail_failed', { user_id: payload.userId, error: sanitizeLogError(err) });
    });

    return {
      success: true,
      message: 'New verification OTP dispatched successfully.',
      expiresIn: '5m',
    };
  }

  public static async enableTwoFactor(userId: string, method: string = 'EMAIL_OTP') {
    const supportedMethod = resolveTwoFactorMethod(method);
    await db.query(`UPDATE users SET is_two_factor_enabled = TRUE, two_factor_method = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1`, [userId, supportedMethod]);
    return { success: true, message: `Two-Factor Authentication (${supportedMethod}) enabled successfully.` };
  }

  public static async disableTwoFactor(userId: string, currentPass: string) {
    const userRes = await db.query('SELECT password_hash FROM users WHERE id = $1', [userId]);
    if (userRes.rows.length === 0 || !(await CryptoEngine.comparePassword(currentPass, userRes.rows[0].password_hash))) {
      throw new Error('Incorrect current password');
    }
    await db.query(`UPDATE users SET is_two_factor_enabled = FALSE, updated_at = CURRENT_TIMESTAMP WHERE id = $1`, [userId]);
    return { success: true, message: 'Two-Factor Authentication disabled.' };
  }
}
