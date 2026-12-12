/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Subscription verification, cancellation & dual-gateway billing status read models.
 */

import { db } from '../../core/db/pool';
import { env } from '../../core/config/env';
import { hmacSha256Hex, signaturesMatch } from './payment-crypto';
import { paymentCoversOrder } from './payment-amount';
import { requireRazorpayId } from './payment-ids';
import { recordBillingReceipt } from './billing-receipt';
import { grantPlanToUser } from './entitlement.service';
import { razorpay, razorpayConfigured, razorpayKeySecret, type RazorpayAccount } from './razorpay.client';
import { zohoConfigured } from './zoho.client';

function toTimestamp(value: unknown): string | null {
  const seconds = Number(value);
  if (!Number.isFinite(seconds) || seconds <= 0) return null;
  return new Date(seconds * 1000).toISOString();
}

export async function verifySubscriptionCheckout(input: {
  userId: string;
  orgId?: string | null;
  razorpayPaymentId: string;
  razorpaySubscriptionId: string;
  razorpaySignature: string;
  account?: RazorpayAccount;
}): Promise<{ subscriptionId: string; planCode: string; status: string }> {
  // Caller-supplied ids must match the gateway's opaque id format before they
  // are used in a signature or a URL path, and they are normalised ONCE so the
  // signature input, the DB lookup and the gateway call all see the same
  // value. The per-field message tells the caller WHICH id was wrong.
  const paymentId = requireRazorpayId('payment', input.razorpayPaymentId);
  const subscriptionId = requireRazorpayId('subscription', input.razorpaySubscriptionId);

  if (!razorpayConfigured(input.account)) throw new Error('Razorpay is not configured');

  const expected = await hmacSha256Hex(
    razorpayKeySecret(input.account),
    `${paymentId}|${subscriptionId}`
  );
  if (!signaturesMatch(expected, input.razorpaySignature)) {
    throw new Error('Invalid subscription payment signature');
  }

  const localRes = await db.query(
    `SELECT s.id, s.org_id, s.plan_code, p.name AS plan_name, p.amount_paise, p.currency
       FROM razorpay_subscriptions s
       LEFT JOIN razorpay_plans p ON p.plan_code = s.plan_code
      WHERE s.razorpay_subscription_id = $1 AND s.user_id = $2
      LIMIT 1`,
    [subscriptionId, input.userId]
  );
  const local = localRes.rows[0];
  if (!local) throw new Error('Subscription not found for this account');

  const payment = await razorpay.fetchPayment(paymentId, input.account);
  if (payment.status === 'authorized') {
    // Manual-capture accounts return `authorized` until captured. Capture the
    // money BEFORE granting the plan; never activate on an authorized-only
    // payment, or a failed capture would leave a paid plan unpaid.
    if (local.amount_paise == null) {
      throw new Error('Cannot capture subscription payment without a plan amount');
    }
    await razorpay.capturePayment(
      paymentId,
      Number(local.amount_paise),
      String(local.currency || 'INR'),
      input.account
    );
  } else if (payment.status !== 'captured') {
    throw new Error(`Subscription payment is ${payment.status}, not captured`);
  }
  if (local.amount_paise != null) {
    const check = paymentCoversOrder(
      {
        paidAmount: typeof payment.amount === 'number' ? Number(payment.amount) : null,
        paidCurrency: payment.currency ?? null,
      },
      Number(local.amount_paise),
      String(local.currency || 'INR')
    );
    if (!check.ok) throw new Error(check.reason ?? 'Subscription payment does not cover plan amount');
  }

  const remote = await razorpay.fetchSubscription(subscriptionId, input.account);
  const remoteStatus = String(remote?.status || '').toLowerCase();
  if (!['active', 'authenticated', 'created'].includes(remoteStatus)) {
    throw new Error(`Subscription is ${remoteStatus || 'invalid'} on Razorpay`);
  }
  const currentStart = toTimestamp(remote?.current_start) ?? new Date().toISOString();
  const currentEnd = toTimestamp(remote?.current_end);

  await db.query(
    `UPDATE razorpay_subscriptions
        SET status = 'ACTIVE',
            paid_count = GREATEST(paid_count, COALESCE($2, 1)),
            last_payment_id = $3,
            current_start = COALESCE($4, current_start),
            current_end = COALESCE($5, current_end),
            updated_at = CURRENT_TIMESTAMP
      WHERE id = $1`,
    [local.id, remote?.paid_count ?? 1, paymentId, currentStart, currentEnd]
  );

  await grantPlanToUser(input.userId, String(local.plan_code));
  void recordBillingReceipt({
    userId: input.userId,
    orgId: (local.org_id as string | null) ?? input.orgId ?? null,
    sourceModule: 'astrology_subscription',
    sourceRefId: String(local.id),
    itemName: `Astrology ${String(local.plan_name || local.plan_code)}`,
    amountPaise: Number(local.amount_paise || 0),
    currency: String(local.currency || 'INR'),
    paymentMethod: 'RAZORPAY',
  });

  return { subscriptionId: String(local.id), planCode: String(local.plan_code), status: 'ACTIVE' };
}

export async function cancelUserSubscription(
  userId: string,
  idOrExternalId: string,
  account: RazorpayAccount = 'platform'
) {
  // The id arrives from the route and may be EITHER our own row id (a UUID —
  // the UI passes `activeSub.id`) or a gateway subscription id. Both are
  // matched against our rows with a parameterised query first; the value that
  // actually reaches Razorpay comes from the row we found, and the client
  // re-validates that one against the gateway format.
  const requested = String(idOrExternalId || '').trim();
  if (!requested || requested.length > 80 || !/^[A-Za-z0-9_-]+$/.test(requested)) {
    throw new Error('Invalid subscription id format');
  }

  const res = await db.query(
    `SELECT id, razorpay_subscription_id, gateway, status
       FROM razorpay_subscriptions
      WHERE user_id = $1 AND (id::text = $2 OR razorpay_subscription_id = $2)
      LIMIT 1`,
    [userId, requested]
  );
  const row = res.rows[0];
  if (!row) throw new Error('Subscription not found');
  if (row.status === 'CANCELLED') {
    return { id: String(row.id), status: 'CANCELLED', cancelAtPeriodEnd: true };
  }

  if (row.gateway === 'RAZORPAY' && razorpayConfigured(account)) {
    await razorpay.cancelSubscription(String(row.razorpay_subscription_id), true, account);
  }

  await db.query(
    `UPDATE razorpay_subscriptions SET cancel_at_period_end = TRUE, updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
    [row.id]
  );
  return { id: String(row.id), status: String(row.status), cancelAtPeriodEnd: true };
}

export async function getUserBillingOverview(userId: string) {
  const subsRes = await db.query(
    `SELECT s.id, s.plan_code, s.status, s.gateway, s.paid_count, s.total_count,
            s.current_start, s.current_end, s.cancel_at_period_end, s.created_at,
            p.name AS plan_name, p.period, p.amount_paise, p.currency
       FROM razorpay_subscriptions s
       LEFT JOIN razorpay_plans p ON p.plan_code = s.plan_code
      WHERE s.user_id = $1
      ORDER BY s.created_at DESC
      LIMIT 10`,
    [userId]
  );

  const zohoRes = await db.query(
    `SELECT id, product_kind, product_ref, plan_code, amount_paise, currency, status, zoho_payment_id, created_at
       FROM zoho_payment_sessions
      WHERE user_id = $1 AND status = 'PAID'
      ORDER BY created_at DESC LIMIT 10`,
    [userId]
  );

  const rzpOrdersRes = await db.query(
    `SELECT id, product_kind, product_ref, plan_code, amount_paise, currency, status, razorpay_order_id, created_at
       FROM razorpay_orders
      WHERE user_id = $1 AND status = 'PAID'
      ORDER BY created_at DESC LIMIT 10`,
    [userId]
  );

  return {
    gateways: { razorpay: razorpayConfigured(), zoho: zohoConfigured() },
    subscriptions: subsRes.rows,
    recentPayments: [
      ...rzpOrdersRes.rows.map((r) => ({ ...r, gateway: 'RAZORPAY' })),
      ...zohoRes.rows.map((z) => ({ ...z, gateway: 'ZOHO' })),
    ].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()).slice(0, 12),
  };
}

export async function getAdminPaymentsOverview() {
  const [plansRes, subsRes] = await Promise.all([
    db.query(
      `SELECT plan_code, name, amount_paise, currency, period, interval_count, razorpay_plan_id, status, synced_at
         FROM razorpay_plans
        ORDER BY amount_paise ASC`
    ),
    db.query(
      `SELECT s.id, s.user_id, u.email, s.plan_code, s.status, s.gateway, s.current_end,
              s.cancel_at_period_end, s.created_at
         FROM razorpay_subscriptions s
         LEFT JOIN users u ON u.id = s.user_id
        ORDER BY s.created_at DESC
        LIMIT 25`
    ),
  ]);

  return {
    gateways: {
      razorpay: razorpayConfigured(),
      zoho: zohoConfigured(),
      zohoEnv: env.ZOHO_PAYMENTS_ENV,
    },
    razorpayPlans: plansRes.rows,
    subscriptions: subsRes.rows,
  };
}
