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
import { razorpayConfigured } from '../payments/razorpay.client';

interface AstrologyAuthContextLike {
  userId?: string;
}

function fail(c: Context, code: string, message: string, status: 400 | 500 | 503) {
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
        data: { products: res.rows, gatewayConfigured: razorpayConfigured() },
      });
    } catch (error) {
      return fail(c, 'PRODUCTS_UNAVAILABLE', (error as Error).message, 500);
    }
  }

  /** Authenticated: create a Razorpay order for one report. */
  public static async checkout(c: Context) {
    const auth = c.get('astrologyAuth') as AstrologyAuthContextLike | undefined;
    if (!auth?.userId) {
      return fail(c, 'UNAUTHORIZED', 'Sign in to purchase a report', 400);
    }

    const body = await c.req.json().catch(() => null);
    if (!body || typeof body.productCode !== 'string') {
      return fail(c, 'INVALID_BODY', 'productCode is required', 400);
    }

    try {
      const order = await createOneTimeOrder({
        userId: auth.userId,
        productCode: body.productCode,
        notes: { source: 'astrology' },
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
    const body = await c.req.json().catch(() => null);
    const required = ['razorpayOrderId', 'razorpayPaymentId', 'razorpaySignature'];

    if (!body || required.some((field) => typeof body[field] !== 'string')) {
      return fail(c, 'INVALID_BODY', 'Checkout fields are required', 400);
    }

    try {
      const result = await verifyCheckoutPayment({
        razorpayOrderId: body.razorpayOrderId,
        razorpayPaymentId: body.razorpayPaymentId,
        razorpaySignature: body.razorpaySignature,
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
      return fail(c, 'UNAUTHORIZED', 'Sign in to subscribe', 400);
    }

    const body = await c.req.json().catch(() => null);
    if (!body || typeof body.planCode !== 'string') {
      return fail(c, 'INVALID_BODY', 'planCode is required', 400);
    }

    try {
      const subscription = await createSubscription({
        userId: auth.userId,
        planCode: body.planCode,
        totalCount: Number(body.totalCount ?? 12),
      });
      return c.json({ success: true, data: subscription }, 201);
    } catch (error) {
      const message = (error as Error).message;
      const status = message === 'Razorpay is not configured' ? 503 : 400;
      return fail(c, 'SUBSCRIPTION_FAILED', message, status);
    }
  }
}
