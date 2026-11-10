/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * AI Staff — dispatch & opt-out endpoints (Phase 1, slice 2)
 */

import { Context } from 'hono';
import { orgOf, fail } from './ai-staff.http';
import { DispatchError, MessagingDispatch } from './messaging/messaging.dispatch';
import { publicErrorMessage } from '../../core/http/error-response';

const statusFor = (code: string): 400 | 404 | 409 => {
  if (code === 'ACTION_NOT_FOUND') return 404;
  if (code === 'APPROVAL_REQUIRED' || code === 'KILL_SWITCH_ON' || code === 'QUIET_HOURS') return 409;
  return 400;
};

export class AiStaffDispatchController {
  /** POST /api/v1/ai-staff/actions/:id/dispatch — send one READY action */
  public static async dispatch(c: Context) {
    try {
      const orgId = orgOf(c);
      const userId = String(c.get('user')?.userId || '');
      const actionId = String(c.req.param('id') || '');
      const summary = await MessagingDispatch.dispatchAction(orgId, userId, actionId);
      return c.json({ success: true, data: summary });
    } catch (err: any) {
      if (err instanceof DispatchError) {
        return c.json(
          { success: false, error: { code: err.code, message: publicErrorMessage(err) } },
          statusFor(err.code)
        );
      }
      return fail(c, err);
    }
  }

  /** GET /api/v1/ai-staff/opt-outs */
  public static async listOptOuts(c: Context) {
    try {
      const orgId = orgOf(c);
      const optOuts = await MessagingDispatch.listOptOuts(orgId);
      return c.json({ success: true, data: { optOuts } });
    } catch (err) {
      return fail(c, err);
    }
  }

  /** POST /api/v1/ai-staff/opt-outs — a parent said stop */
  public static async addOptOut(c: Context) {
    try {
      const orgId = orgOf(c);
      const userId = String(c.get('user')?.userId || '');
      const body = await c.req.json().catch(() => ({}));
      const phone = String(body.phone || '');
      const requested = String(body.channel || 'ALL').toUpperCase();
      const channel = requested as 'WHATSAPP' | 'ALL';
      if (!['WHATSAPP', 'ALL'].includes(channel)) {
        return c.json(
          { success: false, error: { code: 'INVALID_CHANNEL', message: 'channel WHATSAPP ya ALL ho' } },
          400
        );
      }
      const result = await MessagingDispatch.addOptOut(orgId, userId, phone, channel, body.reason);
      return c.json({ success: true, data: result }, 201);
    } catch (err: any) {
      if (err instanceof DispatchError) {
        return c.json(
          { success: false, error: { code: err.code, message: publicErrorMessage(err) } },
          statusFor(err.code)
        );
      }
      return fail(c, err);
    }
  }

  /** GET /api/v1/ai-staff/dispatch-log */
  public static async listLog(c: Context) {
    try {
      const orgId = orgOf(c);
      const limit = Number(c.req.query('limit') || 50);
      const entries = await MessagingDispatch.listLog(orgId, Number.isFinite(limit) ? limit : 50);
      return c.json({ success: true, data: { entries } });
    } catch (err) {
      return fail(c, err);
    }
  }
}
