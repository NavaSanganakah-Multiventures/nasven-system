/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Zoho Payments server-to-server webhook receiver.
 * Verifies X-Zoho-Webhook-Signature over raw body (`t=<ts>,v=<hmac>`) and enforces idempotency.
 */

import { db } from '../../core/db/pool';
import { env } from '../../core/config/env';
import { hmacSha256Hex } from './payment-crypto';
import {
  verifyZohoWebhookHeader,
  zohoPayments,
  zohoConfigured,
} from './zoho.client';
import { activatePaidZohoSession } from './zoho.service';
import { handleZohoRefund } from './refund.service';

export interface ZohoWebhookOutcome {
  accepted: boolean;
  duplicate: boolean;
  handled: string;
  reason?: string;
}

export async function handleZohoWebhook(
  rawBody: string,
  signatureHeader: string | undefined,
  eventIdHeader: string | undefined
): Promise<ZohoWebhookOutcome> {
  void eventIdHeader;
  if (!env.ZOHO_PAYMENTS_WEBHOOK_SECRET) {
    return { accepted: false, duplicate: false, handled: 'none', reason: 'zoho webhook secret not configured' };
  }
  const valid = await verifyZohoWebhookHeader(rawBody, signatureHeader);
  if (!valid) {
    return { accepted: false, duplicate: false, handled: 'none', reason: 'invalid zoho signature' };
  }

  const body = JSON.parse(rawBody) as {
    event_id?: string;
    event_type?: string;
    event_data?: {
      payment?: { payment_id?: string; payments_session_id?: string; payment_session_id?: string };
      refund?: Record<string, unknown>;
    };
  };
  const eventType = String(body.event_type || 'unknown');
  // Dedup key comes from the SIGNED body, never from the x-zoho-event-id
  // header: a captured delivery replayed under a fresh header id would
  // otherwise be applied twice. The body id is authenticated by the
  // signature we just verified; the signature fingerprint is the fallback.
  //
  // The key must fit `zoho_webhook_events.event_id` (VARCHAR 120) — an
  // oversized body id would fail the INSERT outside the try block and make
  // the gateway retry forever.
  const bodyEventId = body.event_id ? String(body.event_id) : '';
  const bodyFingerprint = (await hmacSha256Hex(env.ZOHO_PAYMENTS_WEBHOOK_SECRET, rawBody)).slice(-40);
  const key =
    bodyEventId && `zevt:${bodyEventId}`.length <= 120
      ? `zevt:${bodyEventId}`
      : `zsig:${bodyFingerprint}`;

  const logged = await db.query(
    `INSERT INTO zoho_webhook_events (event_id, event_type, signature_valid, payload)
     VALUES ($1, $2, true, $3::jsonb)
     ON CONFLICT (event_id) DO NOTHING
     RETURNING id`,
    [key, eventType, rawBody]
  );

  if (logged.rows.length === 0) {
    const prior = await db.query(
      'SELECT processed, error FROM zoho_webhook_events WHERE event_id = $1 LIMIT 1',
      [key]
    );
    const prev = prior.rows[0];
    if (!prev || prev.processed || !prev.error) {
      return { accepted: true, duplicate: true, handled: eventType };
    }
  }

  try {
    const payment = body.event_data?.payment;
    const sessionId = payment?.payments_session_id || payment?.payment_session_id;
    const paymentId = payment?.payment_id || '';

    if (
      (eventType === 'payment.succeeded' || eventType === 'payment_session.paid') &&
      sessionId
    ) {
      const local = await db.query<{
        id: string;
        amount_paise: string | number;
        currency?: string | null;
        status: string;
      }>(
        'SELECT id, amount_paise, currency, status FROM zoho_payment_sessions WHERE zoho_session_id = $1 LIMIT 1',
        [sessionId]
      );
      const session = local.rows[0];
      if (session) {
        // Confirm the paid amount against the stored session before
        // activating. Zoho configured हो तो remote payment record से verify
        // करो; वरना signed payload में amount हो तो उसी से compare करो.
        // Amount बिल्कुल न मिले तो fail-closed: event unprocessed रहता है.
        const expectedInr = Number(session.amount_paise) / 100;
        let paidInr = Number((payment as { amount?: unknown }).amount);
        if (!Number.isFinite(paidInr) && zohoConfigured()) {
          const remoteRaw = await zohoPayments.fetchPayment(paymentId);
          const remote = (remoteRaw?.payment ?? remoteRaw ?? {}) as Record<string, unknown>;
          paidInr = Number(remote.amount);
        }
        if (!Number.isFinite(paidInr) || paidInr + 0.01 < expectedInr) {
          throw new Error('Zoho webhook payment amount does not cover the session amount');
        }
        await activatePaidZohoSession({
          sessionRowId: session.id,
          paymentId: paymentId || `zpay_${sessionId}`,
        });
      }
    } else if (eventType === 'refund.succeeded' || eventType === 'payment.refunded') {
      const outcome = await handleZohoRefund(body.event_data as Parameters<typeof handleZohoRefund>[0]);
      // Not recorded yet: fail so the error row is written and the gateway retries (see refund.service.ts).
      if (outcome === 'unmatched') throw new Error('Refund target not recorded yet; retry later');
    } else if (eventType === 'payment.failed' && sessionId) {
      await db.query(
        `UPDATE zoho_payment_sessions SET status = 'FAILED', updated_at = CURRENT_TIMESTAMP
          WHERE zoho_session_id = $1 AND status NOT IN ('PAID', 'REFUNDED')`,
        [sessionId]
      );
    }

    await db.query(
      `UPDATE zoho_webhook_events
          SET processed = true, processed_at = CURRENT_TIMESTAMP
        WHERE event_id = $1`,
      [key]
    );
    return { accepted: true, duplicate: false, handled: eventType };
  } catch (error) {
    await db.query(
      'UPDATE zoho_webhook_events SET error = $2 WHERE event_id = $1',
      [key, (error as Error).message]
    );
    throw error;
  }
}
