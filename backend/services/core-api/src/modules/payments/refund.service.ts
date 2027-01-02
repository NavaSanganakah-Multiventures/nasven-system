/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Refund handling for Razorpay and Zoho webhooks (called only after the signature
 * check and the idempotency insert of the respective webhook handler).
 *
 * Policy:
 *  - A FULL refund revokes the payment: status = 'REFUNDED', refunded_at is set
 *    once (COALESCE keeps the first time). consumeReportUnit() and
 *    hasPurchasedProduct() ignore rows with refunded_at, so the next PDF export is
 *    402. Full means refunded amount >= order amount, or the gateway says the
 *    payment is 'refunded'.
 *  - A PARTIAL refund is logged and ignored. The buyer keeps the units: the
 *    catalogue has no partial value per report, and revoking on a goodwill
 *    refund would punish the customer.
 *  - Already generated PDFs stay downloadable by their owner (media rows are not
 *    touched). Jobs that already hold a unit may finish. Used units are never
 *    decremented by a refund.
 *  - The UPDATE locks one payment row only (see the lock order in jobs.create.ts).
 *  - Only the report entitlement is revoked. Plan subscriptions are not changed.
 *  - The payment/order row is resolved through the payload's order_id/payment_id
 *    (never a user-supplied id). A known order/session id without a row belongs to
 *    another product (our rows exist before checkout) and is ignored with a warning.
 *    A refund that carries ONLY a payment id nobody has recorded yet may have
 *    overtaken the paid event: it is 'unmatched', the webhook throws, and the
 *    existing error-and-retry path reprocesses it.
 *  - Revocation needs ONE payload that shows the full amount: the cumulative
 *    payment.amount_refunded (Razorpay) / payment.refunded_amount (Zoho) or a
 *    single refund covering the price. If a partial refund arrives without the
 *    cumulative figure, it is logged ('refund_partial_unverifiable') for review.
 */
import { db } from '../../core/db/pool';

/** 'unmatched': only a payment id was given and no row carries it yet; the webhook must fail so the gateway retries. */
export type RefundOutcome = 'revoked' | 'partial' | 'ignored' | 'unmatched';

const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : 0);

async function revoke(table: 'razorpay_orders' | 'zoho_payment_sessions', id: string): Promise<void> {
  await db.query(
    `UPDATE ${table}
        SET status = 'REFUNDED', refunded_at = COALESCE(refunded_at, CURRENT_TIMESTAMP), updated_at = CURRENT_TIMESTAMP
      WHERE id = $1`,
    [id]
  );
}

/** Razorpay: refund.processed (payload.refund + payment) and payment.refunded (payload.payment). Amounts in paise. */
export async function handleRazorpayRefund(
  payload: { payment?: { entity?: Record<string, unknown> }; refund?: { entity?: Record<string, unknown> } } | undefined
): Promise<RefundOutcome> {
  const pay = payload?.payment?.entity ?? {};
  const refund = payload?.refund?.entity ?? {};
  if (typeof refund.status === 'string' && refund.status !== 'processed') return 'ignored';
  const paymentId = String(pay.id ?? refund.payment_id ?? '');
  let gatewayOrderId = String(pay.order_id ?? '');
  if (!gatewayOrderId && paymentId) {
    const known = await db.query(
      'SELECT razorpay_order_id FROM razorpay_payments WHERE razorpay_payment_id = $1 LIMIT 1',
      [paymentId]
    );
    gatewayOrderId = String(known.rows[0]?.razorpay_order_id ?? '');
  }
  if (!gatewayOrderId) return paymentId ? 'unmatched' : 'ignored';
  const found = await db.query(
    'SELECT id, amount_paise FROM razorpay_orders WHERE razorpay_order_id = $1 LIMIT 1',
    [gatewayOrderId]
  );
  const order = found.rows[0];
  if (!order) {
    console.warn('[REFUND] razorpay refund for an order we do not hold: ignored');
    return 'ignored';
  }
  const refunded = Math.max(num(pay.amount_refunded), num(refund.amount));
  const full = pay.status === 'refunded' || (refunded > 0 && refunded >= Number(order.amount_paise));
  if (!full) {
    if (pay.amount_refunded === undefined) console.warn('[REFUND] refund_partial_unverifiable: razorpay payload has no cumulative amount_refunded');
    return 'partial';
  }
  await revoke('razorpay_orders', String(order.id));
  return 'revoked';
}

/** Zoho: refund.succeeded (event_data.refund) and payment.refunded (event_data.payment). Amounts in INR. */
export async function handleZohoRefund(
  eventData: { payment?: Record<string, unknown>; refund?: Record<string, unknown> } | undefined
): Promise<RefundOutcome> {
  const pay = eventData?.payment ?? {};
  const refund = eventData?.refund ?? {};
  const sessionId = String(pay.payments_session_id ?? pay.payment_session_id ?? refund.payments_session_id ?? refund.payment_session_id ?? '');
  const paymentId = String(pay.payment_id ?? refund.payment_id ?? '');
  if (!sessionId && !paymentId) return 'ignored';
  const found = await db.query(
    `SELECT id, amount_paise FROM zoho_payment_sessions
      WHERE (zoho_session_id = $1 AND $1 <> '') OR (zoho_payment_id = $2 AND $2 <> '') LIMIT 1`,
    [sessionId, paymentId]
  );
  const session = found.rows[0];
  if (!session) {
    if (!sessionId) return 'unmatched';
    console.warn('[REFUND] zoho refund for a session we do not hold: ignored');
    return 'ignored';
  }
  const refundedInr = Math.max(num(pay.refunded_amount), num(refund.amount));
  const full =
    String(pay.status ?? '').toLowerCase() === 'refunded' ||
    (refundedInr > 0 && refundedInr + 0.01 >= Number(session.amount_paise) / 100);
  if (!full) {
    if (pay.refunded_amount === undefined) console.warn('[REFUND] refund_partial_unverifiable: zoho payload has no cumulative refunded_amount');
    return 'partial';
  }
  await revoke('zoho_payment_sessions', String(session.id));
  return 'revoked';
}
