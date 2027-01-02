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

  // Grant applies the paid plan to EVERY key the user owns, so revoke must
  // downgrade every key as well. The old `plan_type = $2` filter left a second
  // key on the paid plan forever (grant/revoke asymmetry).
  const updated = await db.query(
    `UPDATE astrology_api_keys
        SET plan_type = $2
      WHERE user_id = $1 AND plan_type <> $2
      RETURNING id`,
    [userId, freePlanName]
  );

  if (updated.rows.length === 0) {
    console.error(
      `[PAYMENTS] Nothing to revoke for user ${userId} (plan ${paidPlanName ?? 'any'})`
    );
    return false;
  }

  return true;
}

/** True when the user has a paid, not refunded order for this product. It does
 * not consume a unit and does not check that one is left (createReportJob does). */
export async function hasPurchasedProduct(userId: string, productCode: string): Promise<boolean> {
  const res = await db.query(
    `SELECT id FROM razorpay_orders
      WHERE user_id = $1 AND product_ref = $2 AND status = 'PAID' AND refunded_at IS NULL
      UNION ALL
      SELECT id FROM zoho_payment_sessions
      WHERE user_id = $1 AND product_ref = $2 AND product_kind = 'astrology_report'
        AND status = 'PAID' AND refunded_at IS NULL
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

/** True when ANY other subscription for this user is still active. */
export async function hasOtherActiveSubscription(
  userId: string,
  excludeSubscriptionId: string
): Promise<boolean> {
  const res = await db.query(
    `SELECT id FROM razorpay_subscriptions
      WHERE user_id = $1
        AND status = 'ACTIVE'
        AND razorpay_subscription_id <> $2
      LIMIT 1`,
    [userId, excludeSubscriptionId]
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

/** The product_code that gates deep-report PDF export. Configurable so the
 * gate follows whatever `payment_products` row product management creates —
 * but it must exist before PDF export can be required. */
export const DEEP_REPORT_PRODUCT_CODE = 'astro_deep_report';

/** True when a `payment_products` row exists for `productCode`, whatever its
 * status. ARCHIVED only stops new sales (checkout reads ACTIVE rows); buyers
 * keep the units they paid for. A missing row is still a misconfiguration. */
export async function isEntitlementConfigured(productCode: string): Promise<boolean> {
  const res = await db.query(
    `SELECT 1 FROM payment_products
      WHERE product_code = $1 AND status IN ('ACTIVE', 'ARCHIVED') LIMIT 1`,
    [productCode]
  );
  return res.rows.length > 0;
}

/** Access to the paid deep-report PDF. Fail-closed: when the catalogue has no
 * ACTIVE `astro_deep_report` product the export is refused for everyone except
 * a super admin. `isSuperAdmin` must already be DB-verified by the caller
 * (never pass the raw JWT claim). Otherwise a Razorpay or Zoho paid order for
 * this user and product is required. */
export async function requireDeepReportAccess(
  userId: string,
  isSuperAdmin: boolean
): Promise<{ allowed: boolean; reason?: string; code?: 'NOT_CONFIGURED' | 'NOT_PURCHASED' }> {
  if (isSuperAdmin) return { allowed: true };
  if (!(await isEntitlementConfigured(DEEP_REPORT_PRODUCT_CODE))) {
    console.error(
      `[ENTITLEMENT] Deep-report product ${DEEP_REPORT_PRODUCT_CODE} is missing; PDF export refused`
    );
    return {
      allowed: false,
      code: 'NOT_CONFIGURED',
      reason: 'PDF export is not available right now. Please try again later.',
    };
  }
  const access = await requireProductAccess(userId, DEEP_REPORT_PRODUCT_CODE);
  return access.allowed ? access : { ...access, code: 'NOT_PURCHASED' };
}
