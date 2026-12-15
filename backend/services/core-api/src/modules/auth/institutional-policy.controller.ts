/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Institutional Policy & Domain Rules Controller
 * Manages school single-enrollment limits and TC verification settings.
 * Rule 12 compliant: Sub-250 lines modular controller.
 */

import { Context } from 'hono';
import { InstitutionalPolicyService } from './institutional-policy.service';

export class InstitutionalPolicyController {
  public static async getRules(c: Context) {
    try {
      const orgId = c.req.param('orgId') || c.get('orgId') || c.get('user')?.orgId;
      if (!orgId) {
        return c.json({ success: false, error: { code: 'ORG_REQUIRED', message: 'Organization ID required' } }, 400);
      }
      const rules = await InstitutionalPolicyService.getInstitutionalRules(orgId);
      return c.json({ success: true, data: rules });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'FETCH_FAILED', message: err.message } }, 500);
    }
  }

  public static async updateRules(c: Context) {
    try {
      const orgId = c.req.param('orgId') || c.get('orgId') || c.get('user')?.orgId;
      if (!orgId) {
        return c.json({ success: false, error: { code: 'ORG_REQUIRED', message: 'Organization ID required' } }, 400);
      }
      const body = await c.req.json<Record<string, any>>().catch(() => ({} as Record<string, any>));
      const rules = await InstitutionalPolicyService.updateInstitutionalRules(orgId, body);
      return c.json({ success: true, message: 'Institutional rules updated successfully', data: rules });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'UPDATE_FAILED', message: err.message } }, 500);
    }
  }

  public static async checkEligibility(c: Context) {
    try {
      const user = c.get('user');
      const isOrgAdmin = Boolean(user?.isSuperAdmin || ['OWNER', 'ADMIN'].includes(user?.role || ''));
      const targetOrgId =
        (user?.isSuperAdmin ? c.req.param('orgId') || c.req.query('orgId') : undefined) ||
        c.get('orgId') ||
        user?.orgId;
      const targetUserId = (isOrgAdmin ? c.req.query('userId') : undefined) || user?.userId;

      if (!targetOrgId || !targetUserId) {
        return c.json(
          { success: false, error: { code: 'PARAMS_REQUIRED', message: 'orgId and userId are required' } },
          400
        );
      }

      const result = await InstitutionalPolicyService.checkEnrollmentEligibility(targetUserId, targetOrgId);
      return c.json({ success: true, data: result });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'CHECK_FAILED', message: err.message } }, 500);
    }
  }
}

