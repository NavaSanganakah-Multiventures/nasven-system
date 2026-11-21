/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal — Intake Controller (P1) · Rule 12, Rule 16 §1
 *
 * Client: reads the form for his plan, submits it, reads his own submissions.
 * Director / Superadmin only: review (APPROVED / NEEDS_INFO).
 */

import { Context } from 'hono';
import { PortalIntakeService } from './portal.intake.service';
import { isUuid } from './portal.types';
import { resolvePortalOrgId } from './portal.auth';

export class PortalIntakeController {
  /** GET /intake/form?plan=UDYAM */
  public static async getForm(c: Context) {
    try {
      return c.json({ data: PortalIntakeService.getForm(c.req.query('plan') || 'UDYAM') });
    } catch (err: any) {
      return c.json({ error: err.message }, 400);
    }
  }

  /** POST /intake/responses */
  public static async submit(c: Context) {
    const orgId = resolvePortalOrgId(c);
    if (!orgId || !isUuid(orgId)) return c.json({ error: 'A valid organization is required' }, 400);
    const user = c.get('user');
    const body = await c.req.json().catch(() => ({}));
    try {
      const response = await PortalIntakeService.submitResponse(orgId, user?.id ?? null, {
        planCode: body.planCode || body.plan_code || 'UDYAM',
        payload: body.payload,
        projectId: body.projectId ?? null,
      });
      return c.json({ data: response }, 201);
    } catch (err: any) {
      return c.json({ error: err.message, missing: err?.missing }, Array.isArray(err?.missing) ? 422 : 400);
    }
  }

  /** GET /intake/responses?status=SUBMITTED */
  public static async list(c: Context) {
    const orgId = resolvePortalOrgId(c);
    if (!orgId || !isUuid(orgId)) return c.json({ error: 'A valid organization is required' }, 400);
    try {
      return c.json({ data: await PortalIntakeService.listResponses(orgId, c.req.query('status')) });
    } catch (err: any) {
      return c.json({ error: err.message }, 400);
    }
  }

  /** GET /intake/responses/:responseId */
  public static async get(c: Context) {
    const orgId = resolvePortalOrgId(c);
    const responseId = c.req.param('responseId');
    if (!orgId || !isUuid(orgId) || !isUuid(responseId)) return c.json({ error: 'Valid orgId and responseId are required' }, 400);
    try {
      const row = await PortalIntakeService.getResponse(orgId, responseId);
      if (!row) return c.json({ error: 'Intake response not found' }, 404);
      return c.json({ data: row });
    } catch (err: any) {
      return c.json({ error: err.message }, 500);
    }
  }

  /** PATCH /intake/responses/:responseId/review — Director / Superadmin only */
  public static async review(c: Context) {
    const orgId = resolvePortalOrgId(c);
    const responseId = c.req.param('responseId');
    if (!orgId || !isUuid(orgId) || !isUuid(responseId)) return c.json({ error: 'Valid orgId and responseId are required' }, 400);
    const user = c.get('user');
    const body = await c.req.json().catch(() => ({}));
    try {
      const row = await PortalIntakeService.reviewResponse(orgId, responseId, user?.id ?? null, {
        status: body.status,
        note: body.note,
      });
      if (!row) return c.json({ error: 'Intake response not found' }, 404);
      return c.json({ data: row });
    } catch (err: any) {
      return c.json({ error: err.message }, 400);
    }
  }
}
