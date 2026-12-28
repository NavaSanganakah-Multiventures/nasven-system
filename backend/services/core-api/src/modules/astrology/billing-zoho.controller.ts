/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology Zoho Payments endpoints (/api/v1/astrology/billing/zoho/*).
 * Kept separate from billing.controller.ts to adhere strictly to Rule 12 (< 250 lines).
 */

import type { Context } from 'hono';
import { logger } from '../../core/observability/logger';
import { publicBillingFailure } from './billing-error-response';
import {
  createZohoPlanSession,
  createZohoReportSession,
  verifyZohoCheckoutCallback,
} from '../payments/zoho.service';

interface AstrologyAuthContextLike {
  userId?: string;
  orgId?: string | null;
}

function fail(c: Context, code: string, message: string, status: 400 | 401 | 503) {
  if (status === 503 || code.endsWith('_FAILED')) {
    logger.error('astrology.zoho_billing_failed', { path: c.req.path, code, status, message: message.slice(0, 300) });
  }
  return c.json({ success: false, error: { code, message } }, status);
}

export class AstrologyZohoBillingController {
  public static async subscribe(c: Context) {
    const auth = c.get('astrologyAuth') as AstrologyAuthContextLike | undefined;
    if (!auth?.userId) return fail(c, 'UNAUTHORIZED', 'Sign in to subscribe', 401);

    const body = await c.req.json<Record<string, any>>().catch(() => null);
    if (!body || typeof body.planCode !== 'string') {
      return fail(c, 'INVALID_BODY', 'planCode is required', 400);
    }

    try {
      const session = await createZohoPlanSession({
        userId: auth.userId,
        orgId: auth.orgId ?? null,
        planCode: body.planCode,
      });
      return c.json({ success: true, data: session }, 201);
    } catch (error) {
      const { message, status } = publicBillingFailure(error, 'Zoho Payments');
      return fail(c, 'ZOHO_SESSION_FAILED', message, status);
    }
  }

  public static async checkout(c: Context) {
    const auth = c.get('astrologyAuth') as AstrologyAuthContextLike | undefined;
    if (!auth?.userId) return fail(c, 'UNAUTHORIZED', 'Sign in to purchase a report', 401);

    const body = await c.req.json<Record<string, any>>().catch(() => null);
    if (!body || typeof body.productCode !== 'string') {
      return fail(c, 'INVALID_BODY', 'productCode is required', 400);
    }

    try {
      const session = await createZohoReportSession({
        userId: auth.userId,
        orgId: auth.orgId ?? null,
        productCode: body.productCode,
      });
      return c.json({ success: true, data: session }, 201);
    } catch (error) {
      const { message, status } = publicBillingFailure(error, 'Zoho Payments');
      return fail(c, 'ZOHO_CHECKOUT_FAILED', message, status);
    }
  }

  public static async verify(c: Context) {
    const auth = c.get('astrologyAuth') as AstrologyAuthContextLike | undefined;
    if (!auth?.userId) return fail(c, 'UNAUTHORIZED', 'Sign in to verify payment', 401);

    const body = await c.req.json<Record<string, any>>().catch(() => null);
    const required = ['paymentId', 'paymentSessionId', 'signature'];
    if (!body || required.some((f) => typeof body[f] !== 'string')) {
      return fail(c, 'INVALID_BODY', 'paymentId, paymentSessionId and signature are required', 400);
    }

    try {
      const result = await verifyZohoCheckoutCallback({
        userId: auth.userId,
        paymentId: body.paymentId,
        paymentSessionId: body.paymentSessionId,
        signature: body.signature,
      });
      return c.json({ success: true, data: result });
    } catch (error) {
      const { message, status } = publicBillingFailure(error, 'Zoho Payments');
      return fail(c, 'ZOHO_VERIFY_FAILED', message, status);
    }
  }
}
