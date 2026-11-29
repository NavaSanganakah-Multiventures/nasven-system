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
import { razorpay, razorpayConfigured } from './razorpay.client';

export interface CreateOrderInput {
  userId?: string;
  orgId?: string;
  productCode: string;
  notes?: Record<string, string>;
}

export interface CreatedOrder {
  orderRef: string;
  razorpayOrderId: string;
  amountPaise: number;
  currency: string;
  keyId: string;
  productName: string;
}

function toHex(buffer: ArrayBuffer): string {
  return [...new Uint8Array(buffer)]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(message));
  return toHex(signature);
}

/** Length-safe comparison — never compare signatures with === . */
function signaturesMatch(expected: string, received: string): boolean {
  if (expected.length !== received.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i += 1) {
    diff |= expected.charCodeAt(i) ^ received.charCodeAt(i);
  }
  return diff === 0;
}

function newReceipt(): string {
  const random = crypto.randomUUID().replace(/-/g, '').slice(0, 10);
  return `rcpt_${Date.now()}_${random}`;
}

export async function createOneTimeOrder(input: CreateOrderInput): Promise<CreatedOrder> {
  if (!razorpayConfigured()) {
    throw new Error('Razorpay is not configured');
  }

  const product = await db.query(
    `SELECT product_code, name, amount_paise, currency
       FROM payment_products
      WHERE product_code = $1 AND status = 'ACTIVE'
      LIMIT 1`,
    [input.productCode]
  );
  const row = product.rows[0];
  if (!row) {
    throw new Error(`Unknown product: ${input.productCode}`);
  }

  const amountPaise = Number(row.amount_paise);
  const currency = String(row.currency);
  const receipt = newReceipt();

  const inserted = await db.query(
    `INSERT INTO razorpay_orders
       (org_id, user_id, product_kind, product_ref, amount_paise, currency, receipt, notes)
     VALUES ($1, $2, 'one_time', $3, $4, $5, $6, $7::jsonb)
     RETURNING id`,
    [
      input.orgId ?? null,
      input.userId ?? null,
      input.productCode,
      amountPaise,
      currency,
      receipt,
      JSON.stringify(input.notes ?? {}),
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
    });
  } catch (error) {
    // Do not leave a CREATED row behind when Razorpay refused the order.
    await db
      .query(
        `UPDATE razorpay_orders
            SET status = 'FAILED', updated_at = CURRENT_TIMESTAMP
          WHERE id = $1`,
        [orderRef]
      )
      .catch(() => undefined);
    throw error;
  }

  await db.query(
    `UPDATE razorpay_orders
        SET razorpay_order_id = $2, updated_at = CURRENT_TIMESTAMP
      WHERE id = $1`,
    [orderRef, remote.id]
  );

  return {
    orderRef,
    razorpayOrderId: remote.id,
    amountPaise,
    currency,
    keyId: env.RAZORPAY_KEY_ID,
    productName: String(row.name),
  };
}

export interface VerifyInput {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}

/** Verifies the checkout signature and marks the order paid. */
export async function verifyCheckoutPayment(input: VerifyInput): Promise<{ orderRef: string; productCode: string }> {
  if (!razorpayConfigured()) {
    throw new Error('Razorpay is not configured');
  }

  const expected = await hmacSha256Hex(
    env.RAZORPAY_KEY_SECRET,
    `${input.razorpayOrderId}|${input.razorpayPaymentId}`
  );

  if (!signaturesMatch(expected, input.razorpaySignature)) {
    throw new Error('Invalid payment signature');
  }

  const order = await db.query(
    `SELECT id, product_ref, amount_paise, currency
       FROM razorpay_orders
      WHERE razorpay_order_id = $1
      LIMIT 1`,
    [input.razorpayOrderId]
  );
  const row = order.rows[0];
  if (!row) {
    throw new Error('Order not found for this payment');
  }

  // A signature only proves the payment exists. With manual capture the payment
  // is still `authorized` at this point, so confirm (or capture) before saying
  // anything is paid.
  const payment = await razorpay.fetchPayment(input.razorpayPaymentId);
  if (payment.status === 'authorized') {
    await razorpay.capturePayment(
      input.razorpayPaymentId,
      Number(row.amount_paise),
      String(row.currency)
    );
  } else if (payment.status !== 'captured') {
    throw new Error(`Payment is ${payment.status}, not captured`);
  }

  await db.query(
    `INSERT INTO razorpay_payments
       (order_id, razorpay_payment_id, razorpay_order_id, amount_paise, currency, status, captured_at)
     VALUES ($1, $2, $3, $4, $5, 'CAPTURED', CURRENT_TIMESTAMP)
     ON CONFLICT (razorpay_payment_id) DO NOTHING`,
    [row.id, input.razorpayPaymentId, input.razorpayOrderId, Number(row.amount_paise), String(row.currency)]
  );

  await db.query(
    `UPDATE razorpay_orders
        SET status = 'PAID', updated_at = CURRENT_TIMESTAMP
      WHERE id = $1 AND status <> 'PAID'`,
    [row.id]
  );

  return { orderRef: String(row.id), productCode: String(row.product_ref) };
}
