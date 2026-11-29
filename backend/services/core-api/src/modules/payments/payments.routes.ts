/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Payments routes (mounted at /api/v1/payments).
 * PR-1 scope: plan discovery and the admin sync trigger.
 */

import { Hono } from 'hono';
import type { Context } from 'hono';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { superAdminOnlyMiddleware } from '../../middlewares/rbac.middleware';
import { listActivePlans, syncPlans } from './plans.sync.service';
import { razorpayConfigured } from './razorpay.client';

export const paymentsRouter = new Hono();

/** Public pricing — reads the database only. */
paymentsRouter.get('/plans', async (c: Context) => {
  const productKind = c.req.query('product_kind') ?? 'astrology_plan';

  try {
    const plans = await listActivePlans(productKind);
    return c.json({ success: true, data: { plans, gatewayConfigured: razorpayConfigured() } });
  } catch (error) {
    return c.json(
      {
        success: false,
        error: { code: 'PLANS_UNAVAILABLE', message: (error as Error).message },
      },
      500
    );
  }
});

paymentsRouter.use('*', authMiddleware);

/** Superadmin only: push unsynced plans, then import dashboard plans. */
paymentsRouter.post('/admin/plans/sync', superAdminOnlyMiddleware(), async (c: Context) => {
  try {
    const result = await syncPlans();
    const failed = result.errors.length > 0;
    return c.json({ success: !failed, data: result }, failed ? 502 : 200);
  } catch (error) {
    return c.json(
      {
        success: false,
        error: { code: 'SYNC_FAILED', message: (error as Error).message },
      },
      500
    );
  }
});
