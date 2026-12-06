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

export class SecuritySettingsController {
  public static async getOverview(c: Context) {
    try {
      const user = c.get('user');
      if (!user) return c.json({ success: false, error: { message: 'Unauthorized' } }, 401);

      const overview = await SecuritySettingsService.getSecurityOverview(user.userId, Boolean(user.isSuperAdmin));
      return c.json({ success: true, data: overview });
    } catch (err: any) {
      return c.json({ success: false, error: { message: err.message } }, 400);
    }
  }

  public static async getAuditLogs(c: Context) {
    try {
      const user = c.get('user');
      if (!user) return c.json({ success: false, error: { message: 'Unauthorized' } }, 401);

      // Rule 10 §1.3 — bounded pagination. These values used to reach
      // PostgreSQL unclamped, so `?limit=1000000` pulled the whole audit trail
      // and `?limit=-1` / `?offset=-5` failed the query with a 500.
      const limit = Math.min(Math.max(Math.trunc(Number(c.req.query('limit'))) || 50, 1), 100);
      const offset = Math.max(Math.trunc(Number(c.req.query('offset'))) || 0, 0);

      const logs = await SecurityAuditService.listLogs({
        userId: user.isSuperAdmin ? undefined : user.userId,
        email: user.isSuperAdmin ? undefined : user.email,
        isSuperadmin: Boolean(user.isSuperAdmin),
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

      const body = await c.req.json();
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

      const body = await c.req.json();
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
      if (!user.isSuperAdmin) {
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
      if (!user.isSuperAdmin) {
        return c.json({ success: false, error: { message: 'Superadmin privileges required' } }, 403);
      }

      const body = await c.req.json();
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
