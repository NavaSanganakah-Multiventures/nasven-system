/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Organization Modules Controller — Sovereign Cross-Module Mesh (Rule 09)
 * Rule 12 compliant: Sub-250 lines modular controller.
 */

import { Context } from 'hono';
import { OrgModulesService } from './org-modules.service';
import { publicErrorMessage } from '../../core/http/error-response';

export class OrgModulesController {
  public static async getModules(c: Context) {
    const orgId = c.req.query('orgId') || c.get('orgId') || c.get('user')?.orgId;
    if (!orgId) {
      return c.json({ success: false, error: { code: 'BAD_REQUEST', message: 'orgId is required' } }, 400);
    }

    try {
      const data = await OrgModulesService.getOrgModules(orgId);
      return c.json({ success: true, data });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'MODULES_FETCH_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async updateModules(c: Context) {
    const orgId = c.req.query('orgId') || c.get('orgId') || c.get('user')?.orgId;
    if (!orgId) {
      return c.json({ success: false, error: { code: 'BAD_REQUEST', message: 'orgId is required' } }, 400);
    }

    try {
      const body = await c.req.json();
      if (!Array.isArray(body?.enabledModules)) {
        return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'enabledModules array is required' } }, 400);
      }

      const data = await OrgModulesService.updateOrgModules(orgId, body.enabledModules);
      return c.json({ success: true, message: 'Organization modules updated successfully', data });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'MODULES_UPDATE_FAILED', message: publicErrorMessage(err) } }, 400);
    }
  }
}

