/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Security Settings & Credentials Management Service
 * Password updates, 2FA toggle enforcement, and account integrity
 * Sub-250 Lines Modular Architecture (Rule 12 compliant)
 */

import { db } from '../../core/db/pool';
import { CryptoEngine } from '../../core/security/crypto';
import { MailerService } from '../../core/email/mailer.service';
import { SecurityAuditService } from './security-audit.service';
import { SessionService } from './session.service';
import { env } from '../../core/config/env';
import { isIpAllowed } from '../../core/security/ip-guard';
import { logger, sanitizeLogError } from '../../core/observability/logger';
import { LoginRateLimiter } from '../../core/security/login-rate-limiter';

export class SecuritySettingsService {
  /**
   * Updates user password after rigorous credential verification.
   */
  public static async changePassword(
    userId: string,
    currentPass: string,
    newPass: string,
    clientContext?: { ipAddress?: string; userAgent?: string },
    currentSessionId?: string
  ) {
    if (!newPass || newPass.length < 8) {
      throw new Error('नया पासवर्ड कम से कम 8 अक्षरों का होना चाहिए (Minimum 8 characters required)');
    }
    if (currentPass === newPass) {
      throw new Error('नया पासवर्ड वर्तमान पासवर्ड से भिन्न होना चाहिए (New password must be different)');
    }

    const userRes = await db.query('SELECT id, email, password_hash, full_name FROM users WHERE id = $1', [userId]);
    if (userRes.rows.length === 0) {
      throw new Error('User not found');
    }
    const user = userRes.rows[0];

    const isMatch = await CryptoEngine.comparePassword(currentPass, user.password_hash);
    if (!isMatch) {
      SecurityAuditService.recordEvent({
        userId: user.id,
        email: user.email,
        eventType: 'PASSWORD_CHANGE_FAILED',
        severity: 'WARNING',
        ipAddress: clientContext?.ipAddress,
        userAgent: clientContext?.userAgent,
      }).catch(() => {});
      throw new Error('वर्तमान पासवर्ड गलत है (Incorrect current password)');
    }

    const newHash = await CryptoEngine.hashPassword(newPass);
    try {
      await db.query('UPDATE users SET password_hash = $1, password_changed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = $2', [
        newHash,
        user.id,
      ]);
    } catch (err: any) {
      if (!/column .* does not exist/i.test(err?.message || '')) throw err;
      await db.query('UPDATE users SET password_hash = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2', [newHash, user.id]);
    }

    // Revoke every other session; keep only the one that proved fresh
    // possession — and rotate its refresh credential, so a copy stolen
    // before the change dies with the remediation instead of living on.
    let rotatedRefreshToken: string | null = null;
    if (currentSessionId) {
      await db.query('DELETE FROM user_sessions WHERE user_id = $1 AND id != $2', [user.id, currentSessionId]);
      const rawNext = CryptoEngine.generateSecureToken(32);
      const nextHash = CryptoEngine.sha256(rawNext);
      try {
        // No grace window on a remediation rotation: previous hash cleared,
        // so a stolen pre-change copy dies immediately instead of living
        // through the normal rotation grace.
        const rotated = await db.query(
          `UPDATE user_sessions
           SET refresh_token_hash = $2, previous_refresh_token_hash = NULL,
               refresh_rotated_at = CURRENT_TIMESTAMP
           WHERE id = $1 AND user_id = $3`,
          [currentSessionId, nextHash, user.id]
        );
        if ((rotated.rowCount ?? 0) === 1) rotatedRefreshToken = rawNext;
      } catch (err: any) {
        if (!/column .* does not exist/i.test(err?.message || '')) throw err;
        try {
          const fallback = await db.query('UPDATE user_sessions SET refresh_token_hash = $2 WHERE id = $1 AND user_id = $3', [
            currentSessionId,
            nextHash,
            user.id,
          ]);
          if ((fallback.rowCount ?? 0) === 1) rotatedRefreshToken = rawNext;
        } catch (fbErr: any) {
          logger.warn('security.password_change_rotation_fallback_failed', {
            user_id: user.id,
            error: sanitizeLogError(fbErr),
          });
        }
      }
    } else {
      await db.query('DELETE FROM user_sessions WHERE user_id = $1', [user.id]);
    }

    const device = SessionService.parseDeviceSummary(clientContext?.userAgent);
    await SecurityAuditService.recordEvent({
      userId: user.id,
      email: user.email,
      eventType: 'PASSWORD_CHANGED',
      severity: 'INFO',
      ipAddress: clientContext?.ipAddress,
      userAgent: clientContext?.userAgent,
      deviceSummary: device,
    });

    MailerService.sendPasswordChangeConfirmationEmail(user.email, {
      ipAddress: clientContext?.ipAddress,
      device,
      time: new Date().toLocaleString('hi-IN'),
    }).catch((err) =>
      logger.warn('security.password_change_mail_failed', { user_id: user.id, error: sanitizeLogError(err) })
    );

    return {
      success: true,
      message: 'पासवर्ड सफलतापूर्वक बदल दिया गया है। सुरक्षा कारणों से अन्य सभी सत्र समाप्त कर दिए गए हैं।',
      ...(rotatedRefreshToken ? { refreshToken: rotatedRefreshToken } : {}),
    };
  }

  /**
   * Toggles 2FA authentication method.
   */
  public static async toggleTwoFactor(
    userId: string,
    enable: boolean,
    currentPass: string,
    clientContext?: { ipAddress?: string; userAgent?: string }
  ) {
    const userRes = await db.query('SELECT id, email, password_hash, is_superadmin FROM users WHERE id = $1', [userId]);
    if (userRes.rows.length === 0) throw new Error('User not found');
    const user = userRes.rows[0];

    // Same durable lockout as login/reauth: the password proof on this
    // endpoint must not be brute-forceable with a stolen fresh session.
    const lockout = await LoginRateLimiter.checkLockout(user.email, clientContext?.ipAddress);
    if (lockout.locked) throw new Error(`अत्यधिक असफल प्रयास। सुरक्षा कारणों से यह खाता ${lockout.waitSeconds} सेकंड के लिए अवरुद्ध है।`);
    const isMatch = await CryptoEngine.comparePassword(currentPass, user.password_hash);
    if (!isMatch) {
      await LoginRateLimiter.recordFailure(user.email, clientContext?.ipAddress);
      throw new Error('वर्तमान पासवर्ड गलत है। सुरक्षा सत्यापन विफल रहा।');
    }
    await LoginRateLimiter.recordSuccess(user.email, clientContext?.ipAddress);
    if (!enable && user.is_superadmin) throw new Error('मास्टर एडमिन के लिए 2FA अनिवार्य है; इसे निष्क्रिय नहीं किया जा सकता।');

    await db.query(
      `UPDATE users SET is_two_factor_enabled = $1, two_factor_method = 'EMAIL_OTP', updated_at = CURRENT_TIMESTAMP
       WHERE id = $2`,
      [enable, userId]
    );

    await SecurityAuditService.recordEvent({
      userId: user.id, email: user.email, eventType: enable ? '2FA_ENABLED' : '2FA_DISABLED',
      severity: enable ? 'INFO' : 'WARNING', ipAddress: clientContext?.ipAddress, userAgent: clientContext?.userAgent,
    });

    return {
      success: true,
      isTwoFactorEnabled: enable,
      message: enable ? 'टू-फैक्टर प्रमाणीकरण (2FA) सफलतापूर्वक सक्रिय किया गया।' : 'टू-फैक्टर प्रमाणीकरण (2FA) निष्क्रिय कर दिया गया।',
    };
  }

  /**
   * Fetches high-level security summary.
   */
  public static async getSecurityOverview(userId: string, isSuperadmin: boolean) {
    const userRes = await db.query(
      `SELECT id, email, is_two_factor_enabled, two_factor_method, created_at, updated_at
       FROM users WHERE id = $1`,
      [userId]
    );
    if (userRes.rows.length === 0) {
      throw new Error('User not found');
    }
    const user = userRes.rows[0];

    const sessionRes = await db.query(
      `SELECT COUNT(*)::int as count FROM user_sessions WHERE user_id = $1 AND expires_at > CURRENT_TIMESTAMP`,
      [userId]
    );

    const recentLogs = await SecurityAuditService.listLogs({
      userId: user.id,
      email: user.email,
      isSuperadmin,
      limit: 10,
    });

    return {
      user: {
        id: user.id,
        email: user.email,
        isTwoFactorEnabled: Boolean(user.is_two_factor_enabled),
        twoFactorMethod: user.two_factor_method || 'EMAIL_OTP',
      },
      activeSessionsCount: sessionRes.rows[0]?.count || 0,
      recentAuditLogs: recentLogs,
    };
  }

  /**
   * Retrieves administrative IP perimeter enforcement status & active policy.
   */
  public static getIpPerimeterStatus(clientIp: string) {
    const allowedIps = env.ADMIN_ALLOWED_IPS || [];
    const isEnforced = allowedIps.length > 0 && !allowedIps.includes('*');
    const isCurrentAllowed = isIpAllowed(clientIp, allowedIps);
    const rescueKeyConfigured = Boolean(env.ADMIN_EMERGENCY_KEY && env.ADMIN_EMERGENCY_KEY.length > 0);

    return {
      clientIp,
      isEnforced,
      allowedIps: isEnforced ? allowedIps : ['* (All Networks Allowed)'],
      isCurrentIpAllowed: isCurrentAllowed,
      rescueKeyConfigured,
      mode: isEnforced ? 'RESTRICTED' : 'PERMISSIVE',
    };
  }

  /**
   * Evaluates candidate IP address against active allowlist rules.
   */
  public static testIp(testCandidateIp: string) {
    const allowedIps = env.ADMIN_ALLOWED_IPS || [];
    const isAllowed = isIpAllowed(testCandidateIp, allowedIps);
    const isEnforced = allowedIps.length > 0 && !allowedIps.includes('*');

    return {
      testIp: testCandidateIp,
      isAllowed,
      isEnforced,
      matchedRule: isAllowed ? (isEnforced ? 'MATCHED_ALLOWLIST' : 'PERMISSIVE_WILDCARD') : 'NONE',
    };
  }
}

