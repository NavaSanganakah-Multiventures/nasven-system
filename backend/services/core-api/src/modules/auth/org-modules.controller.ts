/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Organization Modules Controller — Sovereign Cross-Module Mesh (Rule 09)
 * Rule 12 compliant: Sub-250 lines modular controller.
 */

import { Context } from 'hono';
import { logger } from '../../core/observability/logger';
import { OrgModulesService, VALID_MODULES } from './org-modules.service';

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
    } catch {
      logger.error('auth.org_modules_fetch_failed');
      return c.json({ success: false, error: { code: 'MODULES_FETCH_FAILED', message: 'Organization modules are unavailable.' } }, 500);
    }
  }

  public static async updateModules(c: Context) {
    const caller = c.get('user');
    const orgId = (caller?.isSuperAdmin ? c.req.query('orgId') : undefined) || c.get('orgId') || caller?.orgId;
    if (!orgId) {
      return c.json({ success: false, error: { code: 'BAD_REQUEST', message: 'orgId is required' } }, 400);
    }

    let body: Record<string, unknown>;
    try {
      body = await c.req.json<Record<string, unknown>>();
    } catch {
      return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'Request body must be JSON.' } }, 400);
    }
    try {
      if (!Array.isArray(body?.enabledModules)) {
        return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'enabledModules array is required' } }, 400);
      }
      if (!body.enabledModules.every((module) => typeof module === 'string') ||
          !body.enabledModules.some((module: string) => VALID_MODULES.includes(module.toLowerCase().trim() as typeof VALID_MODULES[number]))) {
        return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'At least one valid module is required.' } }, 400);
      }

      const data = await OrgModulesService.updateOrgModules(orgId, body.enabledModules);
      return c.json({ success: true, message: 'Organization modules updated successfully', data });
    } catch {
      logger.error('auth.org_modules_update_failed');
      return c.json({ success: false, error: { code: 'MODULES_UPDATE_FAILED', message: 'Organization modules could not be updated.' } }, 500);
    }
  }
}

