/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal — Payments Controller (P4) · Rule 12, Rule 16
 */

import { Context } from 'hono';
import { resolvePortalOrgId } from './portal.auth';
import { PortalPaymentsService } from './portal.payments.service';
import { isUuid } from './portal.types';

export class PortalPaymentsController {
  public static async submitPayment(c: Context) {
    try {
      const user = c.get('user');
      const orgId = resolvePortalOrgId(c);
      if (!orgId) {
        return c.json({ success: false, error: { message: 'Organization required' } }, 403);
      }

      const quoteId = c.req.param('quoteId');
      if (!quoteId || !isUuid(quoteId)) {
        return c.json({ success: false, error: { message: 'Valid quoteId required' } }, 400);
      }

      const body = await c.req.json().catch(() => ({}));
      if (!body.paymentMethod) {
        return c.json(
          { success: false, error: { message: 'paymentMethod (UPI | BANK_TRANSFER | RAZORPAY) is required' } },
          400
        );
      }

      const payment = await PortalPaymentsService.submitPayment(orgId, user.userId, quoteId, {
        paymentMethod: body.paymentMethod,
        paymentReference: body.paymentReference,
        notes: body.notes,
      });

      return c.json({ success: true, data: payment }, 201);
    } catch (err: any) {
      return c.json({ success: false, error: { message: err.message } }, 400);
    }
  }

  public static async list(c: Context) {
    try {
      const user = c.get('user');
      const orgId = resolvePortalOrgId(c);
      if (!orgId && !user?.isSuperAdmin) {
        return c.json({ success: false, error: { message: 'Organization required' } }, 403);
      }

      const payments = await PortalPaymentsService.listPayments(orgId || '', Boolean(user?.isSuperAdmin));
      return c.json({ success: true, data: payments });
    } catch (err: any) {
      return c.json({ success: false, error: { message: err.message } }, 500);
    }
  }

  public static async listForQuote(c: Context) {
    try {
      const orgId = resolvePortalOrgId(c);
      if (!orgId) {
        return c.json({ success: false, error: { message: 'Organization required' } }, 403);
      }

      const quoteId = c.req.param('quoteId');
      if (!quoteId || !isUuid(quoteId)) {
        return c.json({ success: false, error: { message: 'Valid quoteId required' } }, 400);
      }

      const payments = await PortalPaymentsService.listPaymentsForQuote(orgId, quoteId);
      return c.json({ success: true, data: payments });
    } catch (err: any) {
      return c.json({ success: false, error: { message: err.message } }, 500);
    }
  }

  public static async get(c: Context) {
    try {
      const user = c.get('user');
      const orgId = resolvePortalOrgId(c);
      const paymentId = c.req.param('id');
      if (!paymentId || !isUuid(paymentId)) {
        return c.json({ success: false, error: { message: 'Valid paymentId required' } }, 400);
      }

      const payment = await PortalPaymentsService.getPayment(
        orgId || '',
        paymentId,
        Boolean(user?.isSuperAdmin)
      );
      if (!payment) {
        return c.json({ success: false, error: { message: 'Payment record not found' } }, 404);
      }

      return c.json({ success: true, data: payment });
    } catch (err: any) {
      return c.json({ success: false, error: { message: err.message } }, 500);
    }
  }

  public static async verify(c: Context) {
    try {
      const user = c.get('user');
      const paymentId = c.req.param('id');
      if (!paymentId || !isUuid(paymentId)) {
        return c.json({ success: false, error: { message: 'Valid paymentId required' } }, 400);
      }

      const verified = await PortalPaymentsService.verifyPayment(paymentId, user.userId);
      return c.json({ success: true, data: verified });
    } catch (err: any) {
      return c.json({ success: false, error: { message: err.message } }, 400);
    }
  }

  public static async reject(c: Context) {
    try {
      const user = c.get('user');
      const paymentId = c.req.param('id');
      if (!paymentId || !isUuid(paymentId)) {
        return c.json({ success: false, error: { message: 'Valid paymentId required' } }, 400);
      }

      const body = await c.req.json().catch(() => ({}));
      const reason = body.reason?.trim() || 'Payment could not be verified';

      const rejected = await PortalPaymentsService.rejectPayment(paymentId, user.userId, reason);
      return c.json({ success: true, data: rejected });
    } catch (err: any) {
      return c.json({ success: false, error: { message: err.message } }, 400);
    }
  }
}
