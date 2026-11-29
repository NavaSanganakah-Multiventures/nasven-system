/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Payments routes (mounted at /api/v1/payments).
 * PR-2: plan discovery + admin sync.  PR-3: one-time products, orders, verify.
 *
 * Auth is attached per route — a wildcard `use('*', authMiddleware)` would also
 * cover the public routes registered above it.
 */

import { Hono } from 'hono';
import type { Context } from 'hono';
import { db } from '../../core/db/pool';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { superAdminOnlyMiddleware } from '../../middlewares/rbac.middleware';
import { listActivePlans, syncPlans } from './plans.sync.service';
import { razorpayConfigured, RazorpayError } from './razorpay.client';
import { createOneTimeOrder, verifyCheckoutPayment } from './orders.service';

export const paymentsRouter = new Hono();

/** Public pricing — reads the database only. */
paymentsRouter.get('/plans', async (c: Context) => {
  const productKind = c.req.query('product_kind') ?? 'astrology_plan';

  try {
    const plans = await listActivePlans(productKind);
    return c.json({ success: true, data: { plans, gatewayConfigured: razorpayConfigured() } });
  } catch (error) {
    return c.json(
      { success: false, error: { code: 'PLANS_UNAVAILABLE', message: (error as Error).message } },
      500
    );
  }
});

/** Public one-time product catalogue (reports, single modules). */
paymentsRouter.get('/products', async (c: Context) => {
  const productKind = c.req.query('product_kind') ?? 'astrology_report';

  try {
    const res = await db.query(
      `SELECT product_code, name, description, amount_paise, currency
         FROM payment_products
        WHERE status = 'ACTIVE' AND product_kind = $1
        ORDER BY amount_paise ASC`,
      [productKind]
    );
    return c.json({ success: true, data: { products: res.rows } });
  } catch (error) {
    return c.json(
      { success: false, error: { code: 'PRODUCTS_UNAVAILABLE', message: (error as Error).message } },
      500
    );
  }
});

/** Superadmin only: push unsynced plans, then import dashboard plans. */
paymentsRouter.post(
  '/admin/plans/sync',
  authMiddleware,
  superAdminOnlyMiddleware(),
  async (c: Context) => {
    try {
      const result = await syncPlans();
      if (result.errors.length === 0) {
        return c.json({ success: true, data: result });
      }
      const notConfigured = result.errors.some((message) => message.includes('not configured'));
      return c.json(
        { success: false, data: result, error: { code: 'SYNC_INCOMPLETE', message: result.errors[0] } },
        notConfigured ? 503 : 502
      );
    } catch (error) {
      // A Razorpay-side failure is a bad gateway; anything else is ours.
      const status = error instanceof RazorpayError ? 502 : 500;
      return c.json(
        { success: false, error: { code: 'SYNC_FAILED', message: (error as Error).message } },
        status
      );
    }
  }
);

/** Creates a Razorpay order for a one-time product. Amount is never trusted from the client. */
paymentsRouter.post('/orders', authMiddleware, async (c: Context) => {
  const user = c.get('user');
  const body = await c.req.json().catch(() => null);

  if (!body || typeof body.productCode !== 'string') {
    return c.json(
      { success: false, error: { code: 'INVALID_BODY', message: 'productCode is required' } },
      400
    );
  }

  try {
    const order = await createOneTimeOrder({
      userId: user?.userId,
      orgId: c.get('orgId') || user?.orgId,
      productCode: body.productCode,
      notes: typeof body.notes === 'object' && body.notes !== null ? body.notes : {},
    });
    return c.json({ success: true, data: order }, 201);
  } catch (error) {
    const message = (error as Error).message;
    const status = message === 'Razorpay is not configured' ? 503 : 400;
    return c.json({ success: false, error: { code: 'ORDER_FAILED', message } }, status);
  }
});

/** Verifies the checkout signature and marks the order paid. */
paymentsRouter.post('/orders/verify', authMiddleware, async (c: Context) => {
  const body = await c.req.json().catch(() => null);
  const required = ['razorpayOrderId', 'razorpayPaymentId', 'razorpaySignature'];

  if (!body || required.some((field) => typeof body[field] !== 'string')) {
    return c.json(
      { success: false, error: { code: 'INVALID_BODY', message: 'Checkout fields are required' } },
      400
    );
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
    return c.json({ success: false, error: { code: 'VERIFY_FAILED', message } }, status);
  }
});
