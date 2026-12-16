/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Two-Factor Authentication (2FA) Service
 * 100% In-House Engine: Email OTP (TOTP is rejected until fully implemented)
 */

import jwt from 'jsonwebtoken';
import { CryptoEngine } from '../../core/security/crypto';
import { db } from '../../core/db/pool';
import { env } from '../../core/config/env';
import { sessionPolicy } from '../../core/security/session-policy';
import { MailerService } from '../../core/email/mailer.service';
import { LoginRateLimiter } from '../../core/security/login-rate-limiter';
import { logger, maskEmail, sanitizeLogError } from '../../core/observability/logger';
import { SecurityAuditService } from './security-audit.service';
import { insertUserSession, resolveActiveMembership } from './org-resolution.helper';
import { AdminAccessError, assertSuperAdminUser } from './admin-access';
import { issueTwoFactorChallenge, type TwoFactorChallengeUser } from './two-factor-challenge';
import { resolveTwoFactorMethod } from './two-factor-method';

export class TwoFactorService {
  /**
   * Generates a two-factor challenge during login.
   */
  public static async generateChallenge(
    user: TwoFactorChallengeUser,
    clientContext?: { ipAddress?: string; userAgent?: string }
  ) {
    return issueTwoFactorChallenge(user, clientContext);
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
        algorithms: ['HS256'],
      });
    } catch {
      throw new Error('Invalid or expired 2FA token');
    }

    if (payload.purpose !== 'two_factor_challenge') {
      throw new Error('Invalid token purpose');
    }

    const lockout = await LoginRateLimiter.checkLockout(payload.email, clientContext?.ipAddress);
    if (lockout.locked) {
      throw new Error(`अत्यधिक असफल प्रयास। सुरक्षा कारणों से यह खाता ${lockout.waitSeconds} सेकंड के लिए अवरुद्ध है।`);
    }

    const codeHash = CryptoEngine.sha256(code);
    // Single atomic claim prevents concurrent requests reusing one 2FA OTP.
    const otpRes = await db.query(
      `UPDATE user_otps
       SET is_used = TRUE
       WHERE id = (
         SELECT id FROM user_otps
         WHERE identifier = $1 AND otp_hash = $2 AND purpose = 'TWO_FACTOR_AUTH'
           AND is_used = FALSE AND expires_at > CURRENT_TIMESTAMP
         ORDER BY created_at DESC LIMIT 1
       ) AND is_used = FALSE
       RETURNING id`,
      [payload.email, codeHash]
    );

    if (otpRes.rows.length === 0) {
      const lockRes = await LoginRateLimiter.recordFailure(payload.email, clientContext?.ipAddress);
      SecurityAuditService.recordEvent({ userId: payload.userId, email: payload.email, eventType: '2FA_FAILED', severity: 'WARNING', ipAddress: clientContext?.ipAddress, userAgent: clientContext?.userAgent }).catch(() => {});
      if (lockRes.isNowLocked) {
        throw new Error(`अमान्य OTP कोड। 5 असफल प्रयासों के कारण खाता 15 मिनट के लिए अवरुद्ध कर दिया गया है।`);
      }
      throw new Error('Invalid or expired OTP code');
    }

    await LoginRateLimiter.recordSuccess(payload.email, clientContext?.ipAddress);

    const userRes = await db.query(
      `SELECT id, email, full_name, is_superadmin, last_active_org_id
       FROM users WHERE id = $1`,
      [payload.userId]
    );

    if (userRes.rows.length === 0) {
      throw new Error('User account not found');
    }

    const user = userRes.rows[0];
    if (requireSuperAdmin && !user.is_superadmin) throw new AdminAccessError();
    const isSuperAdmin = Boolean(user.is_superadmin);
    const active = await resolveActiveMembership(user.id, user.last_active_org_id || null);
    const { orgId, role, permissions } = active;

    // Issue a short access token plus the long-lived sliding refresh token
    // (JWT_REFRESH_EXPIRES_IN) with the superadmin claim.
    const rawRefreshToken = CryptoEngine.generateSecureToken(32);
    const refreshHash = CryptoEngine.sha256(rawRefreshToken);
    const refreshExpiresAt = new Date(Date.now() + sessionPolicy.refreshMs);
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
        // This path only runs for accounts whose 2FA is already enabled.
        isTwoFactorEnabled: true,
      },
      tokens: {
        accessToken,
        refreshToken: rawRefreshToken,
        expiresIn: sessionPolicy.accessTtl,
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
        algorithms: ['HS256'],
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

  public static async enableTwoFactor(
    userId: string,
    method: string = 'EMAIL_OTP',
    clientContext?: { ipAddress?: string; userAgent?: string }
  ) {
    const supportedMethod = resolveTwoFactorMethod(method);
    const updated = await db.query(
      `UPDATE users SET is_two_factor_enabled = TRUE, two_factor_method = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING email`,
      [userId, supportedMethod]
    );
    await SecurityAuditService.recordEvent({
      userId, email: updated.rows[0]?.email, eventType: '2FA_ENABLED', severity: 'INFO',
      ipAddress: clientContext?.ipAddress, userAgent: clientContext?.userAgent,
    }).catch(() => {});
    return { success: true, message: `Two-Factor Authentication (${supportedMethod}) enabled successfully.` };
  }

  public static async disableTwoFactor(
    userId: string,
    currentPass: string,
    clientContext?: { ipAddress?: string; userAgent?: string }
  ) {
    const userRes = await db.query('SELECT email, password_hash, is_superadmin FROM users WHERE id = $1', [userId]);
    if (userRes.rows.length === 0) throw new Error('Incorrect current password');
    const user = userRes.rows[0];
    // Durable lockout on the password proof (shared with login/reauth/toggle).
    const lockout = await LoginRateLimiter.checkLockout(user.email, clientContext?.ipAddress);
    if (lockout.locked) throw new Error(`अत्यधिक असफल प्रयास। सुरक्षा कारणों से यह खाता ${lockout.waitSeconds} सेकंड के लिए अवरुद्ध है।`);
    if (!(await CryptoEngine.comparePassword(currentPass, user.password_hash))) {
      await LoginRateLimiter.recordFailure(user.email, clientContext?.ipAddress);
      throw new Error('Incorrect current password');
    }
    await LoginRateLimiter.recordSuccess(user.email, clientContext?.ipAddress);
    if (user.is_superadmin === true) throw new Error('मास्टर एडमिन के लिए 2FA अनिवार्य है; इसे निष्क्रिय नहीं किया जा सकता।');
    await db.query(`UPDATE users SET is_two_factor_enabled = FALSE, updated_at = CURRENT_TIMESTAMP WHERE id = $1`, [userId]);
    await SecurityAuditService.recordEvent({
      userId, email: user.email, eventType: '2FA_DISABLED', severity: 'WARNING',
      ipAddress: clientContext?.ipAddress, userAgent: clientContext?.userAgent,
    }).catch(() => {});
    return { success: true, message: 'Two-Factor Authentication disabled.' };
  }
}
