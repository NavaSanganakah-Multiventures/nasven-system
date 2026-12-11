/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Razorpay webhook receiver.
 *
 * Rules that matter here:
 *  1. The signature is computed over the RAW body — never over a re-serialised
 *     object, or every payload will fail.
 *  2. The idempotency key is the HMAC fingerprint of the SIGNED body.
 *     Razorpay retries, and the same event must never be applied twice —
 *     `x-razorpay-event-id` is request metadata only, because a caller who
 *     controls that header could otherwise replay a captured delivery under a
 *     fresh id. Do not "fix" this back to the header.
 *  3. A webhook is a server-to-server confirmation. It is the source of truth,
 *     not the browser callback.
 *
 * Rule 18: Web Crypto only — runs on Node and Workers unchanged.
 */

import { db } from '../../core/db/pool';
import { env } from '../../core/config/env';
import { hmacSha256Hex, signaturesMatch } from './payment-crypto';
import { razorpayWebhookSecret, type RazorpayAccount } from './razorpay.client';
import { applySubscriptionEvent } from './subscription.service';

export interface WebhookOutcome {
  accepted: boolean;
  duplicate: boolean;
  handled: string;
  reason?: string;
}

interface RazorpayPaymentEntity {
  id?: string;
  order_id?: string;
  amount?: number;
  currency?: string;
  method?: string;
  status?: string;
  error_code?: string | null;
  error_description?: string | null;
}

interface RazorpayWebhookBody {
  event?: string;
  payload?: {
    payment?: { entity?: RazorpayPaymentEntity };
    order?: { entity?: { id?: string; receipt?: string } };
    subscription?: { entity?: Record<string, unknown> };
  };
}

/** `order.paid` may arrive without a captured payment entity. */
async function markOrderPaid(razorpayOrderId: string | undefined): Promise<void> {
  if (!razorpayOrderId) return;
  await db.query(
    `UPDATE razorpay_orders
        SET status = 'PAID', updated_at = CURRENT_TIMESTAMP
      WHERE razorpay_order_id = $1 AND status <> 'PAID'`,
    [razorpayOrderId]
  );
}

async function recordPayment(entity: RazorpayPaymentEntity): Promise<void> {
  if (!entity.id) return;

  const order = await db.query(
    `SELECT id, amount_paise, currency FROM razorpay_orders WHERE razorpay_order_id = $1 LIMIT 1`,
    [entity.order_id ?? null]
  );
  const row = order.rows[0];

  await db.query(
    `INSERT INTO razorpay_payments
       (order_id, razorpay_payment_id, razorpay_order_id, amount_paise, currency, method,
        status, error_code, error_description, captured_at, raw)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9,
             CASE WHEN $11 IN ('captured', 'authorized') THEN CURRENT_TIMESTAMP ELSE NULL END,
             $10::jsonb)
     ON CONFLICT (razorpay_payment_id) DO NOTHING`,
    [
      row?.id ?? null,
      entity.id,
      entity.order_id ?? null,
      Number(entity.amount ?? row?.amount_paise ?? 0),
      entity.currency ?? String(row?.currency ?? 'INR'),
      entity.method ?? null,
      entity.status ?? 'created',
      entity.error_code ?? null,
      entity.error_description ?? null,
      JSON.stringify(entity),
      // $11 repeats the status for the CASE. It must be a SEPARATE parameter:
      // one placeholder used both as a varchar column value and inside an
      // IN-list makes PostgreSQL fail with "inconsistent types deduced for
      // parameter $7" (42P08), which broke every captured-payment webhook.
      entity.status ?? 'created',
    ]
  );

  if (row?.id && entity.status === 'captured') {
    await db.query(
      `UPDATE razorpay_orders SET status = 'PAID', updated_at = CURRENT_TIMESTAMP
        WHERE id = $1 AND status <> 'PAID'`,
      [row.id]
    );

    // A consultation order owns an appointment. The webhook is the source of
    // truth (the browser callback may never arrive — the user closes the tab
    // right after paying), so the appointment has to be marked paid here too.
    await markConsultationPaid(row.id);
  }
}

/**
 * Marks the consultation appointment that belongs to a paid order.
 *
 * The appointment keeps the order id (`astrology_appointments.order_id`),
 * so the link is direct. Only a PENDING appointment is confirmed: a slot
 * that was filled meanwhile must not be confirmed by a late payment.
 */
async function markConsultationPaid(orderId: string): Promise<void> {
  await db.query(
    `UPDATE astrology_appointments a
        SET payment_status = 'PAID',
            status = CASE WHEN a.status = 'PENDING' THEN 'CONFIRMED' ELSE a.status END,
            confirmed_at = CASE WHEN a.status = 'PENDING'
                                THEN COALESCE(a.confirmed_at, CURRENT_TIMESTAMP) ELSE a.confirmed_at END,
            updated_at = CURRENT_TIMESTAMP
      WHERE a.order_id = $1
        AND a.payment_status <> 'PAID'
        AND NOT EXISTS (
          SELECT 1 FROM astrology_appointments other
           WHERE other.org_id = a.org_id
             AND other.id <> a.id
             AND other.preferred_date = a.preferred_date
             AND other.preferred_slot = a.preferred_slot
             AND other.astrologer_id IS NOT DISTINCT FROM a.astrologer_id
             AND other.status = 'CONFIRMED'
             AND a.status = 'PENDING'
        )`,
    [orderId]
  );
}

/**
 * Verifies, records and dispatches one webhook delivery.
 * Returns 2xx-worthy outcomes only; the route maps `accepted: false` to 400.
 */
export async function handleRazorpayWebhook(
  rawBody: string,
  signature: string | undefined,
  eventId: string | undefined,
  account: RazorpayAccount = 'platform'
): Promise<WebhookOutcome> {
  const secret = razorpayWebhookSecret(account);
  if (!secret) {
    return { accepted: false, duplicate: false, handled: 'none', reason: 'webhook secret not configured' };
  }
  if (!signature) {
    return { accepted: false, duplicate: false, handled: 'none', reason: 'missing signature' };
  }

  const expected = await hmacSha256Hex(secret, rawBody);
  if (!signaturesMatch(expected, signature)) {
    return { accepted: false, duplicate: false, handled: 'none', reason: 'invalid signature' };
  }

  const body = JSON.parse(rawBody) as RazorpayWebhookBody;
  const event = body.event ?? 'unknown';
  // Dedup key comes from the SIGNED payload fingerprint, never from an
  // attacker-controlled header: an attacker who captures one valid delivery
  // could otherwise replay it under a fresh x-razorpay-event-id and have the
  // same payment applied twice. The header stays request-metadata only.
  void eventId;
  const key = `sig:${expected.slice(0, 40)}`;

  const logged = await db.query(
    `INSERT INTO razorpay_webhook_events (event_id, event_type, signature_valid, payload)
     VALUES ($1, $2, true, $3::jsonb)
     ON CONFLICT (event_id) DO NOTHING
     RETURNING id`,
    [key, event, rawBody]
  );

  if (logged.rows.length === 0) {
    const prior = await db.query(
      'SELECT processed, error FROM razorpay_webhook_events WHERE event_id = $1 LIMIT 1',
      [key]
    );
    const previous = prior.rows[0];
    // Already handled, or still being handled: treat as duplicate.
    if (!previous || previous.processed || !previous.error) {
      return { accepted: true, duplicate: true, handled: event };
    }
    // A previous attempt failed — fall through and try again.
  }

  try {
    if (event === 'payment.captured' || event === 'payment.failed') {
      await recordPayment(body.payload?.payment?.entity ?? {});
    } else if (event === 'order.paid') {
      await recordPayment(body.payload?.payment?.entity ?? {});
      await markOrderPaid(body.payload?.order?.entity?.id);
    } else if (event.startsWith('subscription.')) {
      await applySubscriptionEvent(event, body.payload?.subscription?.entity ?? {});
    }

    await db.query(
      `UPDATE razorpay_webhook_events
          SET processed = true, processed_at = CURRENT_TIMESTAMP
        WHERE event_id = $1`,
      [key]
    );
    return { accepted: true, duplicate: false, handled: event };
  } catch (error) {
    await db.query(
      `UPDATE razorpay_webhook_events SET error = $2 WHERE event_id = $1`,
      [key, (error as Error).message]
    );
    return { accepted: false, duplicate: false, handled: event, reason: (error as Error).message };
  }
}
