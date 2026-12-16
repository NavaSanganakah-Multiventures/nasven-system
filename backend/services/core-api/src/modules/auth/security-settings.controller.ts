/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Security Settings & Audit Controller
 * Sub-250 Lines Modular Architecture (Rule 12 compliant)
 */

import { Context } from 'hono';
import { SecuritySettingsService } from './security-settings.service';
import { SecurityAuditService } from './security-audit.service';
import { extractClientContext } from '../../core/security/client-context';
import { extractClientIp } from '../../core/security/ip-guard';
import { clampLimit, clampOffset } from '../../core/http/pagination';
import { verifySuperAdminDb } from '../../core/security/superadmin';
import { requireFreshSession, markReauthenticated } from '../../core/security/fresh-session';

export class SecuritySettingsController {
  public static async getOverview(c: Context) {
    try {
      const user = c.get('user');
      if (!user) return c.json({ success: false, error: { message: 'Unauthorized' } }, 401);

      const isDbSuperAdmin = user.isSuperAdmin ? await verifySuperAdminDb(user.userId) : false;
      const overview = await SecuritySettingsService.getSecurityOverview(user.userId, isDbSuperAdmin);
      return c.json({ success: true, data: overview });
    } catch (err: any) {
      return c.json({ success: false, error: { message: err.message } }, 400);
    }
  }

  public static async getAuditLogs(c: Context) {
    try {
      const user = c.get('user');
      if (!user) return c.json({ success: false, error: { message: 'Unauthorized' } }, 401);

      // Bounded pagination: these values used to reach PostgreSQL unclamped,
      // so `?limit=1000000` pulled the whole audit trail and `?limit=-1` /
      // `?offset=-5` failed the query with a 500.
      const limit = clampLimit(c.req.query('limit'));
      const offset = clampOffset(c.req.query('offset'));

      const isDbSuperAdmin = user.isSuperAdmin ? await verifySuperAdminDb(user.userId) : false;
      const logs = await SecurityAuditService.listLogs({
        userId: isDbSuperAdmin ? undefined : user.userId,
        email: isDbSuperAdmin ? undefined : user.email,
        isSuperadmin: isDbSuperAdmin,
        limit,
        offset,
      });

      return c.json({ success: true, data: { logs, count: logs.length } });
    } catch (err: any) {
      return c.json({ success: false, error: { message: err.message } }, 400);
    }
  }

  public static async changePassword(c: Context) {
    try {
      const user = c.get('user');
      if (!user) return c.json({ success: false, error: { message: 'Unauthorized' } }, 401);

      // Step-up: a long-lived session must prove fresh possession before it can
      // be used to replace the password. The user re-authenticates first.
      const fresh = await requireFreshSession(user.sessionId);
      if (!fresh.ok) {
        if (fresh.reason === 'REAUTH_NOT_SUPPORTED') {
          return c.json(
            { success: false, error: { code: 'REAUTH_NOT_SUPPORTED', message: 'Re-authentication is not available yet.' } },
            503
          );
        }
        return c.json(
          { success: false, error: { code: 'REAUTH_REQUIRED', message: 'Please re-authenticate to change your password.' } },
          401
        );
      }

      const body = await c.req.json<Record<string, any>>();
      const { currentPassword, newPassword } = body;
      if (!currentPassword || !newPassword) {
        return c.json({ success: false, error: { message: 'वर्तमान और नया पासवर्ड दोनों अनिवार्य हैं।' } }, 400);
      }

      const clientContext = extractClientContext(c);
      const result = await SecuritySettingsService.changePassword(
        user.userId,
        currentPassword,
        newPassword,
        clientContext,
        user.sessionId
      );

      return c.json({
        success: true,
        message: result.message,
        ...(result.refreshToken ? { data: { refreshToken: result.refreshToken } } : {}),
      });
    } catch (err: any) {
      return c.json({ success: false, error: { message: err.message } }, 400);
    }
  }

  public static async reauthenticate(c: Context) {
    try {
      const user = c.get('user');
      if (!user?.sessionId) {
        return c.json({ success: false, error: { code: 'SESSION_REQUIRED', message: 'Session required' } }, 401);
      }
      const body = await c.req.json<Record<string, any>>().catch(() => ({} as Record<string, any>));
      const result = await markReauthenticated(
        user.sessionId,
        { password: typeof body?.password === 'string' ? body.password : undefined, otp: typeof body?.otp === 'string' ? body.otp : undefined },
        user.userId,
        user.email,
        extractClientIp(c)
      );
      if (result === 'SESSION_GONE') {
        return c.json({ success: false, error: { code: 'SESSION_REVOKED', message: 'Session has been revoked. Please sign in again.' } }, 401);
      }
      if (result === 'LOCKED') {
        return c.json({ success: false, error: { code: 'RATE_LIMITED', message: 'Too many attempts. Please try again later.' } }, 429);
      }
      if (result === 'INVALID_PROOF') {
        return c.json({ success: false, error: { code: 'INVALID_CREDENTIALS', message: 'Incorrect password or code.' } }, 401);
      }
      if (result === 'NOT_SUPPORTED') {
        return c.json({ success: false, error: { code: 'REAUTH_NOT_SUPPORTED', message: 'Re-authentication is not available yet.' } }, 503);
      }
      SecurityAuditService.recordEvent({
        userId: user.userId,
        email: user.email,
        eventType: 'SESSION_REAUTHENTICATED',
        severity: 'INFO',
        ipAddress: extractClientIp(c),
        userAgent: c.req.header('user-agent'),
      }).catch(() => {});
      return c.json({ success: true, message: 'Session re-authenticated.' });
    } catch (err: any) {
      return c.json({ success: false, error: { message: err.message } }, 400);
    }
  }

  public static async toggleTwoFactor(c: Context) {
    try {
      const user = c.get('user');
      if (!user) return c.json({ success: false, error: { message: 'Unauthorized' } }, 401);

      // Step-up: toggling 2FA is a credential change — a long-lived session
      // must have re-authenticated recently, same as change-password.
      const fresh = await requireFreshSession(user.sessionId);
      if (!fresh.ok) {
        if (fresh.reason === 'REAUTH_NOT_SUPPORTED') {
          return c.json(
            { success: false, error: { code: 'REAUTH_NOT_SUPPORTED', message: 'Re-authentication is not available yet.' } },
            503
          );
        }
        return c.json(
          { success: false, error: { code: 'REAUTH_REQUIRED', message: 'Please re-authenticate to change your two-factor settings.' } },
          401
        );
      }

      const body = await c.req.json<Record<string, any>>();
      const { enable, currentPassword } = body;
      if (typeof enable !== 'boolean' || !currentPassword) {
        return c.json({ success: false, error: { message: 'सत्यापन के लिए वर्तमान पासवर्ड आवश्यक है।' } }, 400);
      }

      const clientContext = extractClientContext(c);
      const result = await SecuritySettingsService.toggleTwoFactor(
        user.userId,
        enable,
        currentPassword,
        clientContext
      );

      return c.json({ success: true, data: result });
    } catch (err: any) {
      return c.json({ success: false, error: { message: err.message } }, 400);
    }
  }

  public static async getIpPerimeter(c: Context) {
    try {
      const user = c.get('user');
      if (!user) return c.json({ success: false, error: { message: 'Unauthorized' } }, 401);
      if (!(user.isSuperAdmin && (await verifySuperAdminDb(user.userId)))) {
        return c.json({ success: false, error: { message: 'Superadmin privileges required' } }, 403);
      }

      const clientIp = extractClientIp(c);
      const data = SecuritySettingsService.getIpPerimeterStatus(clientIp);
      return c.json({ success: true, data });
    } catch (err: any) {
      return c.json({ success: false, error: { message: err.message } }, 400);
    }
  }

  public static async testIp(c: Context) {
    try {
      const user = c.get('user');
      if (!user) return c.json({ success: false, error: { message: 'Unauthorized' } }, 401);
      if (!(user.isSuperAdmin && (await verifySuperAdminDb(user.userId)))) {
        return c.json({ success: false, error: { message: 'Superadmin privileges required' } }, 403);
      }

      const body = await c.req.json<Record<string, any>>();
      const ip = body?.ip?.trim();
      if (!ip) {
        return c.json({ success: false, error: { message: 'जाँच हेतु IP पता अनिवार्य है।' } }, 400);
      }

      const data = SecuritySettingsService.testIp(ip);
      return c.json({ success: true, data });
    } catch (err: any) {
      return c.json({ success: false, error: { message: err.message } }, 400);
    }
  }
}
