/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Entitlements: what a paying customer is allowed to use.
 *
 * A subscription upgrades the astrology plan on the user's API key; a one-time
 * purchase is checked against the paid order row. Nothing here invents a price
 * or a plan — both come from the database.
 */

import { db } from '../../core/db/pool';

/**
 * Moves a user onto the plan they paid for. `razorpay_plans.name` is the same
 * name `astrology_plans` uses for its limits, so the quota middleware keeps
 * working without a second mapping table.
 */
export async function grantPlanToUser(userId: string, planCode: string): Promise<boolean> {
  const plan = await db.query(
    'SELECT name FROM razorpay_plans WHERE plan_code = $1 LIMIT 1',
    [planCode]
  );
  const planName = plan.rows[0]?.name;
  if (!planName) return false;

  const updated = await db.query(
    `UPDATE astrology_api_keys
        SET plan_type = $2
      WHERE user_id = $1
      RETURNING id`,
    [userId, String(planName)]
  );

  if (updated.rows.length === 0) {
    console.error(
      `[PAYMENTS] No astrology_api_keys row for user ${userId}; plan ${planCode} was paid but not applied`
    );
    return false;
  }

  return true;
}

/**
 * A cancelled, completed or halted subscription must not keep paid limits.
 * The user drops back to the free plan that `astrology_plans` already defines.
 */
export async function revokePlanForUser(
  userId: string,
  planCode?: string,
  freePlanName = 'free'
): Promise<boolean> {
  let paidPlanName: string | null = null;

  if (planCode) {
    const plan = await db.query(
      'SELECT name FROM razorpay_plans WHERE plan_code = $1 LIMIT 1',
      [planCode]
    );
    paidPlanName = plan.rows[0]?.name ? String(plan.rows[0].name) : null;
  }

  // Only the key that actually holds the paid plan is reset — a user may keep
  // several keys (dashboard, integrations) and they must not all be downgraded.
  const updated = await db.query(
    `UPDATE astrology_api_keys
        SET plan_type = $3
      WHERE user_id = $1 AND plan_type <> $3 AND ($2::text IS NULL OR plan_type = $2)
      RETURNING id`,
    [userId, paidPlanName, freePlanName]
  );

  if (updated.rows.length === 0) {
    console.error(
      `[PAYMENTS] Nothing to revoke for user ${userId} (plan ${paidPlanName ?? 'any'})`
    );
    return false;
  }

  return true;
}

/** True when the user has a paid order for this product. */
export async function hasPurchasedProduct(userId: string, productCode: string): Promise<boolean> {
  const res = await db.query(
    `SELECT id FROM razorpay_orders
      WHERE user_id = $1 AND product_ref = $2 AND status = 'PAID'
      LIMIT 1`,
    [userId, productCode]
  );
  return res.rows.length > 0;
}

/** True when the user has an active subscription for this plan code. */
export async function hasActiveSubscription(userId: string, planCode: string): Promise<boolean> {
  const res = await db.query(
    `SELECT id FROM razorpay_subscriptions
      WHERE user_id = $1 AND plan_code = $2 AND status = 'ACTIVE'
      LIMIT 1`,
    [userId, planCode]
  );
  return res.rows.length > 0;
}

/** Guards a paid endpoint; returns a reason when access should be refused. */
export async function requireProductAccess(
  userId: string,
  productCode: string
): Promise<{ allowed: boolean; reason?: string }> {
  if (await hasPurchasedProduct(userId, productCode)) {
    return { allowed: true };
  }
  return { allowed: false, reason: 'This report has not been purchased on this account.' };
}
