/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * One-time order service: price comes from `payment_products`, never from the
 * client. Razorpay order is created server-side, then verified with the
 * checkout signature before anything is marked paid.
 *
 * Rule 18: Web Crypto only (no node:crypto), so Node and Workers share this.
 */

import { db } from '../../core/db/pool';
import { env } from '../../core/config/env';
import { hmacSha256Hex, signaturesMatch } from './payment-crypto';
import { requireRazorpayId } from './payment-ids';
import { paymentCoversOrder } from './payment-amount';
import { recordBillingReceipt } from './billing-receipt';
import { DEFAULT_REPORT_UNITS, reportUnitsFromNotes } from './entitlement.units';
import { razorpay, razorpayConfigured, razorpayKeySecret, type RazorpayAccount } from './razorpay.client';

export interface CreateOrderInput {
  userId?: string;
  orgId?: string;
  productCode: string;
  notes?: Record<string, string>;
  account?: RazorpayAccount;
  /**
   * Server-side amount override for entities priced outside the
   * `payment_products` catalogue (e.g. astrologer marketplace services). The
   * caller MUST resolve the amount from its own DB row — never from the
   * client. When given, the catalogue is skipped, so a missing `product_code`
   * no longer blocks checkout (PAYMENT_NOT_CONFIGURED).
   */
  direct?: {
    amountPaise: number;
    /** Human-readable order name returned to the caller. */
    name: string;
    /** ISO currency of the server-side amount. Defaults to INR. */
    currency?: string;
  };
}

export interface CreatedOrder {
  orderRef: string;
  razorpayOrderId: string;
  amountPaise: number;
  currency: string;
  keyId: string;
  productName: string;
}

function newReceipt(): string {
  const random = crypto.randomUUID().replace(/-/g, '').slice(0, 10);
  return `rcpt_${Date.now()}_${random}`;
}

/** Razorpay's per-order ceiling, in paise. */
const MAX_ORDER_PAISE = 500_000_000;

export async function createOneTimeOrder(input: CreateOrderInput): Promise<CreatedOrder> {
  if (!razorpayConfigured(input.account)) {
    throw new Error('Razorpay is not configured');
  }

  let amountPaise: number;
  let currency: string;
  let productName: string;
  let reportUnits = DEFAULT_REPORT_UNITS;

  if (input.direct) {
    // Server-resolved amount (caller read it from its own row). The catalogue
    // is skipped, so marketplace services with no `payment_products` row can
    // still take payments. Validate the integer BEFORE any rounding.
    amountPaise = Number(input.direct.amountPaise);
    currency = input.direct.currency || 'INR';
    productName = input.direct.name;
    if (!Number.isInteger(amountPaise) || amountPaise < 100 || amountPaise > MAX_ORDER_PAISE) {
      throw new Error(`Invalid direct order amount: ${input.direct.amountPaise}`);
    }
  } else {
    const product = await db.query(
      `SELECT product_code, name, amount_paise, currency, notes
         FROM payment_products
        WHERE product_code = $1 AND status = 'ACTIVE'
        LIMIT 1`,
      [input.productCode]
    );
    const row = product.rows[0];
    if (!row) {
      throw new Error(`Unknown product: ${input.productCode}`);
    }
    amountPaise = Number(row.amount_paise);
    currency = String(row.currency);
    productName = String(row.name);
    reportUnits = reportUnitsFromNotes(row.notes);
  }

  const receipt = newReceipt();

  const inserted = await db.query(
    `INSERT INTO razorpay_orders
       (org_id, user_id, product_kind, product_ref, amount_paise, currency, receipt, notes, entitlement_units_total)
     VALUES ($1, $2, 'one_time', $3, $4, $5, $6, $7::jsonb, $8)
     RETURNING id`,
    [
      input.orgId ?? null,
      input.userId ?? null,
      input.productCode,
      amountPaise,
      currency,
      receipt,
      JSON.stringify(input.notes ?? {}),
      reportUnits,
    ]
  );
  const orderRef = String(inserted.rows[0].id);

  let remote: { id: string };
  try {
    remote = await razorpay.createOrder({
      amountPaise,
      currency,
      receipt,
      notes: { ...(input.notes ?? {}), order_ref: orderRef, product: input.productCode },
    }, input.account);
  } catch (error) {
    // Do not leave a CREATED row behind when Razorpay refused the order.
    await db
      .query(`UPDATE razorpay_orders SET status = 'FAILED', updated_at = CURRENT_TIMESTAMP WHERE id = $1`, [orderRef])
      .catch(() => undefined);
    throw error;
  }

  await db.query(
    `UPDATE razorpay_orders SET razorpay_order_id = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
    [orderRef, remote.id]
  );

  return {
    orderRef,
    razorpayOrderId: remote.id,
    amountPaise,
    currency,
    keyId: input.account === 'astrology' ? env.ASTROLOGY_RAZORPAY_KEY_ID : env.RAZORPAY_KEY_ID,
    productName,
  };
}

export interface VerifyInput {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
  account?: RazorpayAccount;
  /** Owning user (JWT). When provided, the order must belong to them — a valid
   * signature for someone else's order must not mark THEIR order paid. */
  userId?: string;
}

/** Verifies the checkout signature and marks the order paid. When userId is
 * set, the order must belong to that user (checked in the lookup). */
export async function verifyCheckoutPayment(input: VerifyInput): Promise<{ orderRef: string; productCode: string }> {
  // Normalise once (signature, lookup, gateway all use the same values): a
  // whitespace-padded id must not pass the format gate then fail the HMAC.
  const orderId = requireRazorpayId('order', input.razorpayOrderId);
  const paymentId = requireRazorpayId('payment', input.razorpayPaymentId);

  if (!razorpayConfigured(input.account)) {
    throw new Error('Razorpay is not configured');
  }

  const expected = await hmacSha256Hex(
    razorpayKeySecret(input.account),
    `${orderId}|${paymentId}`
  );

  if (!signaturesMatch(expected, input.razorpaySignature)) {
    throw new Error('Invalid payment signature');
  }

  const order = await db.query(
    `SELECT id, user_id, org_id, product_ref, amount_paise, currency
       FROM razorpay_orders
      WHERE razorpay_order_id = $1 AND ($2::uuid IS NULL OR user_id = $2)
      LIMIT 1`,
    [orderId, input.userId ?? null]
  );
  const row = order.rows[0];
  if (!row) {
    throw new Error('Order not found for this payment');
  }

  // Signature only proves the payment exists; with manual capture it is still
  // `authorized` — capture before saying anything is paid.
  const payment = await razorpay.fetchPayment(paymentId, input.account);
  if (payment.status === 'authorized') {
    await razorpay.capturePayment(
      paymentId,
      Number(row.amount_paise),
      String(row.currency),
      input.account
    );
  } else if (payment.status !== 'captured') {
    throw new Error(`Payment is ${payment.status}, not captured`);
  }

  // The signature proves the payment id belongs to the order, but NOT that the
  // customer paid the full amount. Without this check a partially paid (or
  // zero-value) payment would mark the whole order as PAID.
  const amountCheck = paymentCoversOrder(
    {
      paidAmount: typeof payment.amount === 'number' ? Number(payment.amount) : null,
      paidCurrency: payment.currency ?? null,
    },
    Number(row.amount_paise),
    String(row.currency)
  );
  if (!amountCheck.ok) {
    throw new Error(amountCheck.reason ?? 'Payment does not cover the order');
  }

  await db.query(
    `INSERT INTO razorpay_payments
       (order_id, razorpay_payment_id, razorpay_order_id, amount_paise, currency, status, captured_at)
     VALUES ($1, $2, $3, $4, $5, 'CAPTURED', CURRENT_TIMESTAMP)
     ON CONFLICT (razorpay_payment_id) DO NOTHING`,
    [row.id, paymentId, orderId, Number(row.amount_paise), String(row.currency)]
  );

  await db.query(
    `UPDATE razorpay_orders
        SET status = 'PAID', updated_at = CURRENT_TIMESTAMP
      WHERE id = $1 AND status NOT IN ('PAID', 'REFUNDED')`,
    [row.id]
  );

  void recordBillingReceipt({
    userId: row.user_id ? String(row.user_id) : null,
    orgId: row.org_id ? String(row.org_id) : null,
    sourceModule: 'astrology_report',
    sourceRefId: String(row.id),
    itemName: String(row.product_ref),
    amountPaise: Number(row.amount_paise),
    currency: String(row.currency),
    paymentMethod: 'RAZORPAY',
  });

  return { orderRef: String(row.id), productCode: String(row.product_ref) };
}
