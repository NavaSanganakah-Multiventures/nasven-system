/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * AI Staff — Approval inbox controller + manual policy run
 */

import { Context } from 'hono';
import { ApprovalService } from './approval.service';
import { PolicyService } from './policy.service';
import { PolicyExecutor } from './policy.executor';
import { fail, isRunnable, orgOf } from './ai-staff.http';

export class AiStaffApprovalsController {
  /** GET /api/v1/ai-staff/approvals?status=PENDING */
  public static async list(c: Context) {
    try {
      const approvals = await ApprovalService.list(
        orgOf(c),
        c.req.query('status'),
        Number(c.req.query('limit') || 100)
      );
      return c.json({ success: true, data: approvals });
    } catch (err: any) {
      return fail(c, err);
    }
  }

  /** POST /api/v1/ai-staff/approvals/:id/decide  { decision, note? } */
  public static async decide(c: Context) {
    try {
      const body = await c.req.json();
      const user = c.get('user') as { userId?: string } | undefined;
      if (!user?.userId) {
        return c.json(
          {
            success: false,
            error: { code: 'USER_REQUIRED', message: 'Approval ka faisla ek user ke naam par hona chahiye' },
          },
          400
        );
      }
      const record = await ApprovalService.decide(
        orgOf(c),
        String(c.req.param('id') || ''),
        String(body?.decision || ''),
        user?.userId,
        body?.note ? String(body.note) : undefined
      );
      return c.json({ success: true, data: record });
    } catch (err: any) {
      return fail(c, err);
    }
  }

  /** POST /api/v1/ai-staff/approvals/expire — sweeps stale PENDING requests */
  public static async expire(c: Context) {
    try {
      const expired = await ApprovalService.expireStale(orgOf(c));
      return c.json({ success: true, data: { expired } });
    } catch (err: any) {
      return fail(c, err);
    }
  }

  /** POST /api/v1/ai-staff/policies/:id/run — manual execution of one policy */
  public static async runPolicy(c: Context) {
    try {
      const orgId = orgOf(c);
      const record = await PolicyService.get(orgId, String(c.req.param('id') || ''));
      if (!record) {
        return c.json(
          { success: false, error: { code: 'POLICY_NOT_FOUND', message: 'Policy nahi mili' } },
          404
        );
      }
      if (!isRunnable(record.status)) {
        return c.json(
          {
            success: false,
            error: {
              code: 'POLICY_NOT_ACTIVE',
              message: `Policy ${record.status} hai — pehle activate karein`,
            },
          },
          409
        );
      }
      const policy = typeof record.policy === 'string' ? JSON.parse(record.policy) : record.policy;
      const result = await PolicyExecutor.execute(orgId, policy, record.policy_id, 'MANUAL');
      return c.json({ success: true, data: result });
    } catch (err: any) {
      return fail(c, err);
    }
  }
}
