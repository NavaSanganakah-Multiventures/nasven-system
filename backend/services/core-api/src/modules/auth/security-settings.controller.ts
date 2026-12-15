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
        clientContext
      );

      return c.json({ success: true, message: result.message });
    } catch (err: any) {
      return c.json({ success: false, error: { message: err.message } }, 400);
    }
  }

  public static async toggleTwoFactor(c: Context) {
    try {
      const user = c.get('user');
      if (!user) return c.json({ success: false, error: { message: 'Unauthorized' } }, 401);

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
