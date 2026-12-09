/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Payments routes (mounted at /api/v1/payments).
 *
 * Public by design: /plans, /products and /webhook/razorpay (the webhook's
 * auth is its signature). Every other route carries `authMiddleware`
 * explicitly — a wildcard `use('*')` would also cover the public ones.
 */

import { Hono } from 'hono';
import type { Context } from 'hono';
import { db } from '../../core/db/pool';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { superAdminOnlyMiddleware } from '../../middlewares/rbac.middleware';
import { listActivePlans, syncPlans } from './plans.sync.service';
import { razorpayConfigured, RazorpayError } from './razorpay.client';
import { createOneTimeOrder, verifyCheckoutPayment } from './orders.service';
import { handleRazorpayWebhook } from './razorpay.webhook';
import { createSubscription } from './subscription.service';
import { getAdminPaymentsOverview } from './billing-overview.service';
import { zohoConfigured } from './zoho.client';
import { handleZohoWebhook } from './zoho.webhook';

export const paymentsRouter = new Hono();

/** Public gateway availability indicator (never leaks keys). */
paymentsRouter.get('/gateways', (c: Context) => {
  return c.json({
    success: true,
    data: { razorpay: razorpayConfigured(), zoho: zohoConfigured() },
  });
});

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

/** Razorpay server-to-server webhook. Public: the HMAC signature is the auth. */
paymentsRouter.post('/webhook/razorpay', async (c: Context) => {
  const raw = await c.req.text();

  try {
    const outcome = await handleRazorpayWebhook(
      raw,
      c.req.header('x-razorpay-signature'),
      c.req.header('x-razorpay-event-id')
    );

    if (!outcome.accepted) {
      return c.json(
        { success: false, error: { code: 'WEBHOOK_REJECTED', message: outcome.reason ?? 'rejected' } },
        400
      );
    }
    return c.json({ success: true, data: outcome });
  } catch (error) {
    return c.json(
      { success: false, error: { code: 'WEBHOOK_FAILED', message: (error as Error).message } },
      400
    );
  }
});

/** Zoho Payments server-to-server webhook. Public: X-Zoho-Webhook-Signature is the auth. */
paymentsRouter.post('/webhook/zoho', async (c: Context) => {
  const raw = await c.req.text();
  try {
    const outcome = await handleZohoWebhook(
      raw,
      c.req.header('x-zoho-webhook-signature'),
      c.req.header('x-zoho-event-id')
    );
    if (!outcome.accepted) {
      return c.json(
        { success: false, error: { code: 'WEBHOOK_REJECTED', message: outcome.reason ?? 'rejected' } },
        400
      );
    }
    return c.json({ success: true, data: outcome });
  } catch (error) {
    return c.json(
      { success: false, error: { code: 'WEBHOOK_FAILED', message: (error as Error).message } },
      400
    );
  }
});

/** Superadmin only: overview of Razorpay plans, Zoho readiness, and subscriptions. */
paymentsRouter.get(
  '/admin/overview',
  authMiddleware,
  superAdminOnlyMiddleware(),
  async (c: Context) => {
    try {
      const overview = await getAdminPaymentsOverview();
      return c.json({ success: true, data: overview });
    } catch (error) {
      return c.json(
        { success: false, error: { code: 'OVERVIEW_FAILED', message: (error as Error).message } },
        500
      );
    }
  }
);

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

/** Creates a Razorpay subscription for a plan that is already synced. */
paymentsRouter.post('/subscriptions', authMiddleware, async (c: Context) => {
  const user = c.get('user');
  const body = await c.req.json().catch(() => null);

  if (!body || typeof body.planCode !== 'string') {
    return c.json(
      { success: false, error: { code: 'INVALID_BODY', message: 'planCode is required' } },
      400
    );
  }

  try {
    const subscription = await createSubscription({
      userId: user?.userId,
      orgId: c.get('orgId') || user?.orgId,
      planCode: body.planCode,
      totalCount: Number(body.totalCount ?? 12),
    });
    return c.json({ success: true, data: subscription }, 201);
  } catch (error) {
    const message = (error as Error).message;
    const status = message === 'Razorpay is not configured' ? 503 : 400;
    return c.json({ success: false, error: { code: 'SUBSCRIPTION_FAILED', message } }, status);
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
