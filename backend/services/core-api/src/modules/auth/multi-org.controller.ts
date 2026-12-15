/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Multi-Org SaaS Auth Controller
 * Self-service org registration, membership listing, verified org switching.
 */

import { Context } from 'hono';
import { MultiOrgService } from './multi-org.service';
import { OrgSwitchService } from './org-switch.service';

export class MultiOrgController {
  public static async registerOrganization(c: Context) {
    try {
      const body = await c.req.json<Record<string, any>>();
      if (!body.name || !body.ownerEmail || !body.ownerName || !body.ownerPassword) {
        return c.json(
          {
            success: false,
            error: {
              code: 'INVALID_INPUT',
              message: 'name, ownerEmail, ownerName and ownerPassword are required',
            },
          },
          400
        );
      }
      if (body.ownerPassword.length < 8) {
        return c.json(
          {
            success: false,
            error: { code: 'WEAK_PASSWORD', message: 'ownerPassword must be at least 8 characters long' },
          },
          400
        );
      }
      const result = await MultiOrgService.registerOrganization(body as Parameters<typeof MultiOrgService.registerOrganization>[0]);
      return c.json(
        {
          success: true,
          message: 'Organization registered. Verification is pending — public marketplace listing unlocks after superadmin verification.',
          data: result,
        },
        201
      );
    } catch (err: any) {
      return c.json(
        { success: false, error: { code: 'ORG_REGISTRATION_FAILED', message: err.message } },
        400
      );
    }
  }

  public static async myOrganizations(c: Context) {
    try {
      const user = c.get('user');
      const memberships = await MultiOrgService.listMemberships(user.userId, user.orgId || null);
      return c.json({
        success: true,
        data: {
          total: memberships.length,
          memberships,
          activeOrgId: user.orgId || null,
        },
      });
    } catch (err: any) {
      return c.json(
        { success: false, error: { code: 'MY_ORGS_FAILED', message: err.message } },
        500
      );
    }
  }

  /** Enterprise identity model: existing logged-in user creates a new org (OWNER). */
  public static async createOrganization(c: Context) {
    try {
      const user = c.get('user');
      const body = await c.req.json<Record<string, any>>();
      if (!body.name) {
        return c.json(
          { success: false, error: { code: 'INVALID_INPUT', message: 'name is required' } },
          400
        );
      }
      const result = await MultiOrgService.createOrgForUser(user.userId, body as Parameters<typeof MultiOrgService.createOrgForUser>[1], user.sessionId);
      return c.json(
        {
          success: true,
          message: 'Organization created. Verification is pending — public marketplace listing unlocks after superadmin verification.',
          data: result,
        },
        201
      );
    } catch (err: any) {
      return c.json(
        { success: false, error: { code: 'ORG_CREATE_FAILED', message: err.message } },
        400
      );
    }
  }

  public static async switchOrganization(c: Context) {
    try {
      const user = c.get('user');
      const body = await c.req.json<Record<string, any>>();
      if (!body.orgId) {
        return c.json(
          { success: false, error: { code: 'INVALID_INPUT', message: 'orgId is required' } },
          400
        );
      }
      const result = await OrgSwitchService.switchOrg(user.userId, body.orgId, user.sessionId);
      return c.json({
        success: true,
        message: 'Active organization switched successfully',
        data: result,
      });
    } catch (err: any) {
      return c.json(
        { success: false, error: { code: 'SWITCH_ORG_FAILED', message: err.message } },
        403
      );
    }
  }
}