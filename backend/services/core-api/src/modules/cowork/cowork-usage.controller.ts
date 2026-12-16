/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cowork usage endpoints — own usage for every user; platform overview
 * for OWNER/ADMIN/super-admin only.
 */

import { Context } from 'hono';
import * as usageSvc from './cowork-usage.service';
import { CoworkError } from './cowork.types';
import { fail, ok, userId } from './cowork-http';

function daysParam(c: Context): number {
  const n = Number(c.req.query('days') ?? 30);
  return Number.isFinite(n) ? Math.min(Math.max(Math.floor(n), 1), 90) : 30;
}

export class CoworkUsageController {
  public static async getMyUsage(c: Context) {
    try {
      return ok(c, await usageSvc.getMyUsage(userId(c), daysParam(c)));
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async getAdminOverview(c: Context) {
    try {
      const user = c.get('user') as
        | { role?: string; isSuperAdmin?: boolean }
        | undefined;
      if (!user?.isSuperAdmin && user?.role !== 'OWNER' && user?.role !== 'ADMIN') {
        throw new CoworkError(403, 'FORBIDDEN', 'केवल प्रशासक के लिए');
      }
      return ok(c, await usageSvc.getAdminOverview(daysParam(c)));
    } catch (e) {
      return fail(c, e);
    }
  }
}
