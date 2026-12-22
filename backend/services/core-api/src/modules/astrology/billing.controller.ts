/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology billing endpoints — what a visitor can buy, and the two ways to buy
 * it: a one-time report or a recurring plan.
 *
 * Mounted under /api/v1/astrology/billing/*. Prices are never sent by the
 * client; the order service reads them from `payment_products`.
 */

import type { Context } from 'hono';
import { db } from '../../core/db/pool';
import { createOneTimeOrder, verifyCheckoutPayment } from '../payments/orders.service';
import { createSubscription } from '../payments/subscription.service';
import {
  cancelUserSubscription,
  getUserBillingOverview,
  verifySubscriptionCheckout,
} from '../payments/billing-overview.service';
import { razorpayConfigured } from '../payments/razorpay.client';
import { zohoConfigured } from '../payments/zoho.client';
import { logger } from '../../core/observability/logger';

interface AstrologyAuthContextLike {
  userId?: string;
  orgId?: string | null;
}

const CYCLES_PER_YEAR: Record<string, number> = {
  daily: 365,
  weekly: 52,
  monthly: 12,
  quarterly: 4,
  yearly: 1,
};

/** Razorpay charges per billing cycle, not per month — derive the count from the plan. */
async function cyclesForPlan(planCode: string): Promise<number> {
  const res = await db.query(
    'SELECT period FROM razorpay_plans WHERE plan_code = $1 LIMIT 1',
    [planCode]
  );
  const period = res.rows[0]?.period ? String(res.rows[0].period) : 'monthly';
  return CYCLES_PER_YEAR[period] ?? 12;
}

function fail(c: Context, code: string, message: string, status: 400 | 401 | 500 | 503) {
  // Gateway and storage failures used to vanish without a trace — the client
  // saw a bare status and the logs had nothing to diagnose. Log every real
  // failure (validation and expected 401s stay out of the noise).
  if (status === 500 || status === 503 || code.endsWith('_FAILED')) {
    logger.error('astrology.billing_failed', {
      path: c.req.path,
      code,
      status,
      message: message.slice(0, 300),
    });
  }
  return c.json({ success: false, error: { code, message } }, status);
}

export class AstrologyBillingController {
  /** Public: the one-time report catalogue. */
  public static async products(c: Context) {
    try {
      const res = await db.query(
        `SELECT product_code, name, description, amount_paise, currency
           FROM payment_products
          WHERE status = 'ACTIVE' AND product_kind = 'astrology_report'
          ORDER BY amount_paise ASC`
      );
      return c.json({
        success: true,
        data: {
          products: res.rows,
          gatewayConfigured: razorpayConfigured('astrology') || zohoConfigured(),
          gateways: { razorpay: razorpayConfigured('astrology'), zoho: zohoConfigured() },
        },
      });
    } catch (error) {
      logger.error('astrology.billing_products_failed', { message: (error as Error).message.slice(0, 300) });
      return fail(c, 'PRODUCTS_UNAVAILABLE', 'Products are temporarily unavailable.', 500);
    }
  }

  /** Authenticated: create a Razorpay order for one report. */
  public static async checkout(c: Context) {
    const auth = c.get('astrologyAuth') as AstrologyAuthContextLike | undefined;
    if (!auth?.userId) {
      return fail(c, 'UNAUTHORIZED', 'Sign in to purchase a report', 401);
    }

    const body = await c.req.json<Record<string, any>>().catch(() => null);
    if (!body || typeof body.productCode !== 'string') {
      return fail(c, 'INVALID_BODY', 'productCode is required', 400);
    }

    try {
      const order = await createOneTimeOrder({
        userId: auth.userId,
        orgId: auth.orgId ?? undefined,
        productCode: body.productCode,
        notes: { source: 'astrology' },
        account: 'astrology',
      });
      return c.json({ success: true, data: order }, 201);
    } catch (error) {
      const message = (error as Error).message;
      const status = message === 'Razorpay is not configured' ? 503 : 400;
      return fail(c, 'CHECKOUT_FAILED', message, status);
    }
  }

  /** Authenticated: verify the checkout signature and mark the order paid. */
  public static async verify(c: Context) {
    const auth = c.get('astrologyAuth') as AstrologyAuthContextLike | undefined;
    if (!auth?.userId) {
      return fail(c, 'UNAUTHORIZED', 'Sign in to verify a payment', 401);
    }
    const body = await c.req.json<Record<string, any>>().catch(() => null);
    const required = ['razorpayOrderId', 'razorpayPaymentId', 'razorpaySignature'];

    if (!body || required.some((field) => typeof body[field] !== 'string')) {
      return fail(c, 'INVALID_BODY', 'Checkout fields are required', 400);
    }

    try {
      const result = await verifyCheckoutPayment({
        razorpayOrderId: body.razorpayOrderId,
        razorpayPaymentId: body.razorpayPaymentId,
        razorpaySignature: body.razorpaySignature,
        account: 'astrology',
        userId: auth.userId,
      });
      return c.json({ success: true, data: result });
    } catch (error) {
      const message = (error as Error).message;
      const status = message === 'Razorpay is not configured' ? 503 : 400;
      return fail(c, 'VERIFY_FAILED', message, status);
    }
  }

  /** Authenticated: start a recurring subscription for a plan. */
  public static async subscribe(c: Context) {
    const auth = c.get('astrologyAuth') as AstrologyAuthContextLike | undefined;
    if (!auth?.userId) {
      return fail(c, 'UNAUTHORIZED', 'Sign in to subscribe', 401);
    }

    const body = await c.req.json<Record<string, any>>().catch(() => null);
    if (!body || typeof body.planCode !== 'string') {
      return fail(c, 'INVALID_BODY', 'planCode is required', 400);
    }

    try {
      const subscription = await createSubscription({
        userId: auth.userId,
        orgId: auth.orgId ?? undefined,
        planCode: body.planCode,
        totalCount: Number(body.totalCount ?? (await cyclesForPlan(body.planCode))),
        account: 'astrology',
      });
      return c.json({ success: true, data: subscription }, 201);
    } catch (error) {
      const message = (error as Error).message;
      const status = message === 'Razorpay is not configured' ? 503 : 400;
      return fail(c, 'SUBSCRIPTION_FAILED', message, status);
    }
  }

  /** Authenticated: verify in-app Razorpay subscription signature and grant plan immediately. */
  public static async verifySubscription(c: Context) {
    const auth = c.get('astrologyAuth') as AstrologyAuthContextLike | undefined;
    if (!auth?.userId) {
      return fail(c, 'UNAUTHORIZED', 'Sign in to verify subscription', 401);
    }
    const body = await c.req.json<Record<string, any>>().catch(() => null);
    const required = ['razorpayPaymentId', 'razorpaySubscriptionId', 'razorpaySignature'];
    if (!body || required.some((f) => typeof body[f] !== 'string')) {
      return fail(c, 'INVALID_BODY', 'Subscription checkout signature fields are required', 400);
    }

    try {
      const result = await verifySubscriptionCheckout({
        userId: auth.userId,
        orgId: auth.orgId ?? null,
        razorpayPaymentId: body.razorpayPaymentId,
        razorpaySubscriptionId: body.razorpaySubscriptionId,
        razorpaySignature: body.razorpaySignature,
        account: 'astrology',
      });
      return c.json({ success: true, data: result });
    } catch (error) {
      const message = (error as Error).message;
      const status = message === 'Razorpay is not configured' ? 503 : 400;
      return fail(c, 'VERIFY_FAILED', message, status);
    }
  }

  /** Authenticated: list current user's subscriptions, recent payments and active gateways. */
  public static async status(c: Context) {
    const auth = c.get('astrologyAuth') as AstrologyAuthContextLike | undefined;
    if (!auth?.userId) {
      return fail(c, 'UNAUTHORIZED', 'Sign in to view billing status', 401);
    }
    try {
      const overview = await getUserBillingOverview(auth.userId);
      return c.json({ success: true, data: overview });
    } catch (error) {
      logger.error('astrology.billing_status_failed', { message: (error as Error).message.slice(0, 300) });
      return fail(c, 'STATUS_FAILED', 'Billing status is temporarily unavailable.', 500);
    }
  }

  /** Authenticated: schedule cancellation at end of current billing period. */
  public static async cancelSubscription(c: Context) {
    const auth = c.get('astrologyAuth') as AstrologyAuthContextLike | undefined;
    if (!auth?.userId) {
      return fail(c, 'UNAUTHORIZED', 'Sign in to cancel subscription', 401);
    }
    const id = (c.req.param('id') || '').trim();
    if (!id) return fail(c, 'INVALID_ID', 'Subscription id is required', 400);

    try {
      const result = await cancelUserSubscription(auth.userId, id, 'astrology');
      return c.json({ success: true, data: result });
    } catch (error) {
      return fail(c, 'CANCEL_FAILED', (error as Error).message, 400);
    }
  }
}
