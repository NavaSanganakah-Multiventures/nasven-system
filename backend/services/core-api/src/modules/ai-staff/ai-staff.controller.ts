/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * AI Staff Controller — settings, policy compile/preview, activation, dry-run
 */

import { Context } from 'hono';
import { AutonomyService } from './autonomy.service';
import { PolicyService } from './policy.service';
import { ActionLedger } from './action.ledger';
import { PolicyBlockedError, PolicyValidationError } from './ai-staff.types';
import { TOOL_CATALOG, EVENT_CATALOG, THRESHOLD_FIELDS } from './policy.catalog';

const orgOf = (c: Context): string => {
  const user = c.get('user') as { orgId?: string; isSuperAdmin?: boolean } | undefined;
  return String(c.get('orgId') || user?.orgId || '');
};

const fail = (c: Context, err: any) => {
  if (err instanceof PolicyValidationError) {
    return c.json(
      { success: false, error: { code: err.code, message: err.message, details: err.details } },
      400
    );
  }
  if (err instanceof PolicyBlockedError) {
    return c.json(
      { success: false, error: { code: err.code, message: err.message, hint: 'Kill switch off karein' } },
      409
    );
  }
  return c.json(
    { success: false, error: { code: 'AI_STAFF_FAILED', message: err?.message || 'unexpected error' } },
    500
  );
};

export class AiStaffController {
  /** GET /api/v1/ai-staff/settings */
  public static async getSettings(c: Context) {
    try {
      const settings = await AutonomyService.getSettings(orgOf(c));
      return c.json({ success: true, data: settings });
    } catch (err: any) {
      return fail(c, err);
    }
  }

  /** PUT /api/v1/ai-staff/settings */
  public static async updateSettings(c: Context) {
    try {
      const body = await c.req.json();
      const user = c.get('user') as { userId?: string } | undefined;
      const settings = await AutonomyService.updateSettings(orgOf(c), body, user?.userId);
      return c.json({ success: true, data: settings });
    } catch (err: any) {
      return fail(c, err);
    }
  }

  /** POST /api/v1/ai-staff/kill-switch  { on: boolean } */
  public static async killSwitch(c: Context) {
    try {
      const body = await c.req.json().catch(() => ({}));
      const user = c.get('user') as { userId?: string } | undefined;
      const settings = await AutonomyService.setKillSwitch(
        orgOf(c),
        body.on !== false,
        user?.userId
      );
      return c.json({
        success: true,
        data: settings,
        message: settings.kill_switch ? 'AI Staff paused' : 'AI Staff resumed',
      });
    } catch (err: any) {
      return fail(c, err);
    }
  }

  /** GET /api/v1/ai-staff/catalog — vocabulary the dashboard can offer */
  public static async catalog(c: Context) {
    return c.json({
      success: true,
      data: { tools: TOOL_CATALOG, events: EVENT_CATALOG, thresholdFields: THRESHOLD_FIELDS },
    });
  }

  /** POST /api/v1/ai-staff/policies/preview  { text } */
  public static async previewPolicy(c: Context) {
    try {
      const body = await c.req.json();
      if (!body?.text || String(body.text).trim().length < 8) {
        throw new PolicyValidationError('Niyam likhein (kam se kam 8 akshar)', [
          'Example: "har Somwar subah 9 baje bakaya fees ka reminder bhejo"',
        ]);
      }
      const result = await PolicyService.preview(orgOf(c), String(body.text));
      return c.json({
        success: true,
        data: {
          understood: result.compiled.policy,
          warnings: result.compiled.warnings,
          compiledBy: result.compiled.compiledBy,
          dryRun: result.preview,
        },
      });
    } catch (err: any) {
      return fail(c, err);
    }
  }

  /** POST /api/v1/ai-staff/policies  { text, activate? } */
  public static async createPolicy(c: Context) {
    try {
      const body = await c.req.json();
      const user = c.get('user') as { userId?: string } | undefined;
      const result = await PolicyService.create(
        orgOf(c),
        String(body?.text || ''),
        user?.userId,
        Boolean(body?.activate)
      );
      return c.json({ success: true, data: result }, 201);
    } catch (err: any) {
      return fail(c, err);
    }
  }

  /** GET /api/v1/ai-staff/policies */
  public static async listPolicies(c: Context) {
    try {
      const policies = await PolicyService.list(orgOf(c));
      return c.json({ success: true, data: policies });
    } catch (err: any) {
      return fail(c, err);
    }
  }

  /** GET /api/v1/ai-staff/policies/:id */
  public static async getPolicy(c: Context) {
    try {
      const record = await PolicyService.get(orgOf(c), String(c.req.param('id') || ''));
      if (!record) {
        return c.json(
          { success: false, error: { code: 'POLICY_NOT_FOUND', message: 'Policy nahi mili' } },
          404
        );
      }
      return c.json({ success: true, data: record });
    } catch (err: any) {
      return fail(c, err);
    }
  }

  /** POST /api/v1/ai-staff/policies/:id/status  { status } */
  public static async setStatus(c: Context) {
    try {
      const body = await c.req.json();
      const user = c.get('user') as { userId?: string } | undefined;
      const record = await PolicyService.setStatus(
        orgOf(c),
        String(c.req.param('id') || ''),
        String(body?.status || ''),
        user?.userId
      );
      return c.json({ success: true, data: record });
    } catch (err: any) {
      return fail(c, err);
    }
  }

  /** POST /api/v1/ai-staff/policies/:id/dry-run */
  public static async dryRun(c: Context) {
    try {
      const preview = await PolicyService.dryRun(orgOf(c), String(c.req.param('id') || ''));
      return c.json({ success: true, data: preview });
    } catch (err: any) {
      return fail(c, err);
    }
  }

  /** GET /api/v1/ai-staff/actions */
  public static async listActions(c: Context) {
    try {
      const actions = await ActionLedger.listActions(orgOf(c), Number(c.req.query('limit') || 50));
      return c.json({ success: true, data: actions });
    } catch (err: any) {
      return fail(c, err);
    }
  }
}
