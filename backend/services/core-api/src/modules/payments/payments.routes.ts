/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Payments routes (mounted at /api/v1/payments).
 * PR-2 scope: plan discovery and the admin sync trigger.
 */

import { Hono } from 'hono';
import type { Context } from 'hono';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { superAdminOnlyMiddleware } from '../../middlewares/rbac.middleware';
import { listActivePlans, syncPlans } from './plans.sync.service';
import { razorpayConfigured, RazorpayError } from './razorpay.client';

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

/**
 * Superadmin only: push unsynced plans, then import dashboard plans.
 * Auth is attached per route on purpose — a wildcard `use('*', authMiddleware)`
 * would also cover the public routes registered above it.
 */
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
      const notConfigured = result.errors.some((message) =>
        message.includes('not configured')
      );
      return c.json(
        { success: false, data: result, error: { code: 'SYNC_INCOMPLETE', message: result.errors[0] } },
        notConfigured ? 503 : 502
      );
    } catch (error) {
      // A Razorpay-side failure is a bad gateway; anything else is ours.
      const status = error instanceof RazorpayError ? 502 : 500;
      return c.json(
        {
          success: false,
          error: { code: 'SYNC_FAILED', message: (error as Error).message },
        },
        status
      );
    }
  }
);
