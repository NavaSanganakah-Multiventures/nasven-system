/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Zoho Payments checkout & subscription activation service.
 * Prices always come from `razorpay_plans` / `payment_products` in PostgreSQL.
 */

import { db } from '../../core/db/pool';
import { env } from '../../core/config/env';
import { grantPlanToUser } from './entitlement.service';
import { recordBillingReceipt } from './billing-receipt';
import { DEFAULT_REPORT_UNITS as DEFAULT_REPORT_UNITS, reportUnitsFromNotes } from './entitlement.units';
import { verifyZohoCallbackSignature, zohoConfigured, zohoPayments } from './zoho.client';

export interface ZohoCreatedSession {
  gateway: 'ZOHO';
  kind: 'plan' | 'report';
  code: string;
  itemName: string;
  amountPaise: number;
  amountInr: string;
  currency: string;
  paymentSessionId: string;
  accountId: string;
  apiKey: string;
  isTestMode: boolean;
}

const PERIOD_DAYS: Record<string, number> = { daily: 1, weekly: 7, monthly: 30, quarterly: 90, yearly: 365 };

function newRef(prefix: string): string {
  return `${prefix}_${Date.now()}_${crypto.randomUUID().replace(/-/g, '').slice(0, 10)}`;
}

async function provisionZohoSession(params: {
  userId: string;
  orgId?: string | null;
  kind: 'plan' | 'report';
  productKind: 'astrology_plan' | 'astrology_report';
  code: string;
  itemName: string;
  description: string;
  amountPaise: number;
  currency: string;
  notes?: Record<string, unknown>; reportUnits?: number;
  metaData: Array<{ key: string; value: string }>;
}): Promise<ZohoCreatedSession> {
  const referenceNumber = newRef(params.kind === 'plan' ? 'zsub' : 'zord');
  const inserted = await db.query<{ id: string }>(
    `INSERT INTO zoho_payment_sessions
       (org_id, user_id, product_kind, product_ref, plan_code, amount_paise, currency, reference_number, notes, entitlement_units_total)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10)
     RETURNING id`,
    [
      params.orgId ?? null,
      params.userId,
      params.productKind,
      params.code,
      params.kind === 'plan' ? params.code : null,
      params.amountPaise,
      params.currency,
      referenceNumber,
      JSON.stringify(params.notes ?? {}), params.reportUnits ?? DEFAULT_REPORT_UNITS,
    ]
  );
  const rowId = inserted.rows[0].id;

  try {
    const remote = await zohoPayments.createPaymentSession({
      amountPaise: params.amountPaise,
      currency: params.currency,
      description: params.description,
      referenceNumber,
      metaData: params.metaData,
    });
    await db.query('UPDATE zoho_payment_sessions SET zoho_session_id = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1', [rowId, remote.paymentSessionId]);
    return {
      gateway: 'ZOHO',
      kind: params.kind,
      code: params.code,
      itemName: params.itemName,
      amountPaise: params.amountPaise,
      amountInr: (params.amountPaise / 100).toFixed(2),
      currency: params.currency,
      paymentSessionId: remote.paymentSessionId,
      accountId: env.ZOHO_PAYMENTS_ACCOUNT_ID,
      apiKey: env.ZOHO_PAYMENTS_API_KEY,
      isTestMode: env.ZOHO_PAYMENTS_ENV === 'sandbox',
    };
  } catch (error) {
    await db.query(`UPDATE zoho_payment_sessions SET status = 'FAILED', updated_at = CURRENT_TIMESTAMP WHERE id = $1`, [rowId]).catch(() => undefined);
    throw error;
  }
}

export async function createZohoPlanSession(input: {
  userId: string;
  orgId?: string | null;
  planCode: string;
}): Promise<ZohoCreatedSession> {
  if (!zohoConfigured()) throw new Error('Zoho Payments is not configured');

  const planRes = await db.query(
    `SELECT plan_code, name, description, amount_paise, currency, period FROM razorpay_plans WHERE plan_code = $1 AND status = 'ACTIVE' LIMIT 1`,
    [input.planCode]
  );
  const plan = planRes.rows[0];
  if (!plan) throw new Error(`Unknown plan: ${input.planCode}`);

  return provisionZohoSession({
    userId: input.userId,
    orgId: input.orgId,
    kind: 'plan',
    productKind: 'astrology_plan',
    code: input.planCode,
    itemName: `Jyotish ${String(plan.name).toUpperCase()}`,
    description: String(plan.description || `NASVEN Jyotish ${plan.name}`),
    amountPaise: Number(plan.amount_paise),
    currency: String(plan.currency || 'INR'),
    notes: { period: plan.period },
    metaData: [
      { key: 'plan_code', value: input.planCode },
      { key: 'user_id', value: input.userId },
      ...(input.orgId ? [{ key: 'org_id', value: input.orgId }] : []),
    ],
  });
}

export async function createZohoReportSession(input: { userId: string; orgId?: string | null; productCode: string }): Promise<ZohoCreatedSession> {
  if (!zohoConfigured()) throw new Error('Zoho Payments is not configured');

  const prodRes = await db.query(
    `SELECT product_code, name, description, amount_paise, currency, notes FROM payment_products WHERE product_code = $1 AND status = 'ACTIVE' LIMIT 1`,
    [input.productCode]
  );
  const product = prodRes.rows[0];
  if (!product) throw new Error(`Unknown product: ${input.productCode}`);

  return provisionZohoSession({
    userId: input.userId,
    orgId: input.orgId,
    kind: 'report',
    productKind: 'astrology_report',
    code: input.productCode,
    itemName: String(product.name),
    description: String(product.description || product.name),
    amountPaise: Number(product.amount_paise),
    currency: String(product.currency || 'INR'),
    reportUnits: reportUnitsFromNotes(product.notes),
    metaData: [
      { key: 'product_code', value: input.productCode },
      { key: 'user_id', value: input.userId },
    ],
  });
}

export async function activatePaidZohoSession(input: {
  sessionRowId: string;
  paymentId: string;
}): Promise<{ kind: string; code: string; planActivated: boolean }> {
  const res = await db.query(
    `SELECT z.*, p.period, p.name AS plan_name
       FROM zoho_payment_sessions z
       LEFT JOIN razorpay_plans p ON p.plan_code = z.plan_code
      WHERE z.id = $1 LIMIT 1`,
    [input.sessionRowId]
  );
  const row = res.rows[0];
  if (!row) throw new Error('Zoho payment session not found');

  await db.query(
    `UPDATE zoho_payment_sessions
        SET status = 'PAID',
            zoho_payment_id = COALESCE(zoho_payment_id, $2),
            updated_at = CURRENT_TIMESTAMP
      WHERE id = $1`,
    [row.id, input.paymentId]
  );

  let planActivated = false;
  if (row.product_kind === 'astrology_plan' && row.plan_code && row.user_id) {
    const days = PERIOD_DAYS[String(row.period || 'monthly')] ?? 30;
    const now = new Date();
    const end = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
    const externalId = `zoho_${String(row.zoho_session_id || row.id)}`.slice(0, 60);

    await db.query(
      `INSERT INTO razorpay_subscriptions
         (org_id, user_id, plan_code, razorpay_subscription_id, status, total_count, paid_count,
          current_start, current_end, gateway, last_payment_id)
       VALUES ($1, $2, $3, $4, 'ACTIVE', 1, 1, $5, $6, 'ZOHO', $7)
       ON CONFLICT (razorpay_subscription_id) DO UPDATE SET
         status = 'ACTIVE',
         paid_count = GREATEST(razorpay_subscriptions.paid_count, 1),
         last_payment_id = EXCLUDED.last_payment_id,
         current_start = COALESCE(razorpay_subscriptions.current_start, EXCLUDED.current_start),
         current_end = COALESCE(razorpay_subscriptions.current_end, EXCLUDED.current_end),
         updated_at = CURRENT_TIMESTAMP`,
      [row.org_id ?? null, row.user_id, row.plan_code, externalId, now.toISOString(), end.toISOString(), input.paymentId]
    );
    planActivated = await grantPlanToUser(String(row.user_id), String(row.plan_code));
  }

  void recordBillingReceipt({
    userId: row.user_id ? String(row.user_id) : null,
    orgId: row.org_id ? String(row.org_id) : null,
    sourceModule: row.product_kind === 'astrology_plan' ? 'astrology_subscription' : 'astrology_report',
    sourceRefId: String(row.id),
    itemName: String(row.plan_name || row.product_ref || row.plan_code),
    amountPaise: Number(row.amount_paise),
    currency: String(row.currency || 'INR'),
    paymentMethod: 'ZOHO_PAYMENTS',
  });

  return { kind: String(row.product_kind), code: String(row.plan_code || row.product_ref || ''), planActivated };
}

export async function verifyZohoCheckoutCallback(input: {
  userId: string;
  paymentId: string;
  paymentSessionId: string;
  signature: string;
}) {
  if (!zohoConfigured()) throw new Error('Zoho Payments is not configured');

  const sigValid = await verifyZohoCallbackSignature(input.paymentId, input.paymentSessionId, input.signature);
  if (!sigValid) throw new Error('Invalid Zoho payment signature');

  const res = await db.query<{ id: string; amount_paise: string | number; currency: string }>(
    'SELECT id, amount_paise, currency FROM zoho_payment_sessions WHERE zoho_session_id = $1 AND user_id = $2 LIMIT 1',
    [input.paymentSessionId, input.userId]
  );
  const row = res.rows[0];
  if (!row) throw new Error('Zoho payment session not found for this account');

  const remoteRaw = await zohoPayments.fetchPayment(input.paymentId);
  const paymentObj = (remoteRaw?.payment ?? remoteRaw ?? {}) as Record<string, unknown>;
  const remoteStatus = String(paymentObj.status ?? '').toLowerCase();
  if (!['succeeded', 'success', 'paid', 'captured'].includes(remoteStatus)) {
    throw new Error(`Zoho payment status is ${remoteStatus || 'unverified'}`);
  }
  const expectedInr = Number(row.amount_paise) / 100;
  const remoteAmt = Number(paymentObj.amount);
  if (!Number.isFinite(remoteAmt)) throw new Error('Zoho payment amount is missing');
  if (remoteAmt + 0.01 < expectedInr) {
    throw new Error('Zoho payment amount is less than session amount');
  }

  return activatePaidZohoSession({ sessionRowId: row.id, paymentId: input.paymentId });
}
