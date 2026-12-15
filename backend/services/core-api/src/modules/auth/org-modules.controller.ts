/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Organization Modules Controller — Sovereign Cross-Module Mesh (Rule 09)
 * Rule 12 compliant: Sub-250 lines modular controller.
 */

import { Context } from 'hono';
import { OrgModulesService } from './org-modules.service';

export class OrgModulesController {
  public static async getModules(c: Context) {
    const caller = c.get('user');
    const orgId = (caller?.isSuperAdmin ? c.req.query('orgId') : undefined) || c.get('orgId') || caller?.orgId;
    if (!orgId) {
      return c.json({ success: false, error: { code: 'BAD_REQUEST', message: 'orgId is required' } }, 400);
    }

    try {
      const data = await OrgModulesService.getOrgModules(orgId);
      return c.json({ success: true, data });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'MODULES_FETCH_FAILED', message: err.message } }, 500);
    }
  }

  public static async updateModules(c: Context) {
    const caller = c.get('user');
    const orgId = (caller?.isSuperAdmin ? c.req.query('orgId') : undefined) || c.get('orgId') || caller?.orgId;
    if (!orgId) {
      return c.json({ success: false, error: { code: 'BAD_REQUEST', message: 'orgId is required' } }, 400);
    }

    try {
      const body = await c.req.json<Record<string, any>>();
      if (!Array.isArray(body?.enabledModules)) {
        return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'enabledModules array is required' } }, 400);
      }

      const data = await OrgModulesService.updateOrgModules(orgId, body.enabledModules);
      return c.json({ success: true, message: 'Organization modules updated successfully', data });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'MODULES_UPDATE_FAILED', message: err.message } }, 400);
    }
  }
}

