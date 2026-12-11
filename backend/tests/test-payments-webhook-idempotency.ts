/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Payment webhook idempotency / replay-safety tests.
 *
 * A webhook is a public, unauthenticated-by-session endpoint: its only trust
 * anchor is the HMAC signature over the raw body. The dedup key therefore has
 * to come from the SIGNED payload, never from a header the caller controls —
 * otherwise a captured delivery could be replayed under a fresh event id and
 * applied twice.
 *
 * Run (real DB): USE_REAL_DB=true npx tsx backend/tests/test-payments-webhook-idempotency.ts
 */

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { db } from '../services/core-api/src/core/db/pool';
import { handleRazorpayWebhook } from '../services/core-api/src/modules/payments/razorpay.webhook';
import { handleZohoWebhook } from '../services/core-api/src/modules/payments/zoho.webhook';

const SECRET = 'ci_webhook_secret_idempotency';
const STAMP = Date.now();

function sign(secret: string, rawBody: string): string {
  return crypto.createHmac('sha256', secret).update(rawBody, 'utf8').digest('hex');
}

async function run(): Promise<void> {
  console.log('\n===== RUNNING PAYMENT WEBHOOK IDEMPOTENCY SUITE =====\n');
  process.env.RAZORPAY_WEBHOOK_SECRET = SECRET;

  const rawBody = JSON.stringify({
    event: 'payment.captured',
    payload: {
      payment: {
        entity: {
          id: `pay_IDEMP_${STAMP}`,
          order_id: `order_IDEMP_${STAMP}`,
          amount: 250000,
          currency: 'INR',
          status: 'captured',
        },
      },
    },
  });
  const signature = sign(SECRET, rawBody);

  // 1. A tampered signature is rejected before anything is recorded.
  const rejected = await handleRazorpayWebhook(rawBody, 'f'.repeat(64), `evt_bad_${STAMP}`, 'platform');
  assert.equal(rejected.accepted, false, 'Tampered signature must be rejected');
  assert.equal(rejected.reason, 'invalid signature', 'Tampered signature reason');

  // 2. A valid delivery is accepted exactly once. The reason is part of the
  //    message so a failing run says WHAT the handler complained about.
  const accepted = await handleRazorpayWebhook(rawBody, signature, `evt_ok_${STAMP}`, 'platform');
  assert.equal(accepted.accepted, true, `Valid signed webhook accepted (reason: ${accepted.reason ?? 'none'})`);
  assert.equal(accepted.duplicate, false, 'First delivery is not a duplicate');

  // 3. The SAME delivery under a FRESH event id is still a duplicate — the
  //    dedup key is the signed fingerprint, so a replay cannot be smuggled in.
  const replay = await handleRazorpayWebhook(rawBody, signature, `evt_replay_${STAMP + 1}`, 'platform');
  assert.equal(replay.accepted, true, 'Replayed delivery is still accepted (2xx)');
  assert.equal(replay.duplicate, true, 'Replayed delivery under a fresh event id is a duplicate');

  // 4. The dedup row is keyed by the signature fingerprint, not the header.
  const rows = await db.query<{ event_id: string }>(
    'SELECT event_id FROM razorpay_webhook_events WHERE payload::text LIKE $1 ORDER BY received_at ASC',
    [`%pay_IDEMP_${STAMP}%`]
  );
  assert.ok(rows.rows.length >= 1, 'Webhook event row was recorded');
  assert.ok(
    rows.rows.every((row) => row.event_id.startsWith('sig:')),
    'Dedup key is the signature fingerprint, never the caller-supplied header id'
  );

  // 5. A DIFFERENT signed payload is a different event and is processed.
  const otherBody = JSON.stringify({
    event: 'payment.captured',
    payload: {
      payment: {
        entity: {
          id: `pay_IDEMP2_${STAMP}`,
          order_id: `order_IDEMP2_${STAMP}`,
          amount: 110000,
          currency: 'INR',
          status: 'captured',
        },
      },
    },
  });
  const otherAccepted = await handleRazorpayWebhook(otherBody, sign(SECRET, otherBody), `evt_ok2_${STAMP}`, 'platform');
  assert.equal(otherAccepted.accepted, true, 'Second, different event accepted');
  assert.equal(otherAccepted.duplicate, false, 'A different signed payload is not a duplicate');

  // 6. Cleanup so repeated CI runs stay deterministic.
  await db.query('DELETE FROM razorpay_webhook_events WHERE payload::text LIKE $1', [`%pay_IDEMP%`]);
  await db.query('DELETE FROM razorpay_payments WHERE razorpay_payment_id LIKE $1', [`pay_IDEMP%`]);

  // --- Zoho: same replay rule, plus the fingerprint fallback -------------
  process.env.ZOHO_PAYMENTS_WEBHOOK_SECRET = SECRET;
  const zohoBody = JSON.stringify({
    event_id: `evt_zoho_IDEMP_${STAMP}`,
    event_type: 'payment.succeeded',
    event_data: { payment: { payment_id: `zpay_IDEMP_${STAMP}` } },
  });
  const zohoTs = String(Date.now());
  const zohoSig = sign(SECRET, `${zohoTs}.${zohoBody}`);
  const zohoHeader = `t=${zohoTs},v=${zohoSig}`;

  const zohoAccepted = await handleZohoWebhook(zohoBody, zohoHeader, `hdr_${STAMP}`);
  assert.equal(zohoAccepted.accepted, true, 'Valid Zoho webhook accepted');
  assert.equal(zohoAccepted.duplicate, false, 'First Zoho delivery is not a duplicate');

  // Same signed body, FRESH header id -> still a duplicate.
  const zohoReplay = await handleZohoWebhook(zohoBody, zohoHeader, `hdr_other_${STAMP}`);
  assert.equal(zohoReplay.accepted, true, 'Replayed Zoho delivery is still accepted (2xx)');
  assert.equal(zohoReplay.duplicate, true, 'Zoho replay under a fresh header id is a duplicate');

  // A body WITHOUT event_id falls back to the signature fingerprint: the same
  // body twice is a duplicate, a different body is not.
  const zohoNoId = JSON.stringify({
    event_type: 'payment.succeeded',
    event_data: { payment: { payment_id: `zpay_NOID_${STAMP}` } },
  });
  const zohoNoIdSig = sign(SECRET, `${zohoTs}.${zohoNoId}`);
  const noIdHeader = `t=${zohoTs},v=${zohoNoIdSig}`;
  const noIdFirst = await handleZohoWebhook(zohoNoId, noIdHeader, `hdr_${STAMP}_a`);
  assert.equal(noIdFirst.accepted, true, 'Zoho delivery without event_id accepted');
  assert.equal(noIdFirst.duplicate, false, 'First id-less Zoho delivery is not a duplicate');
  const noIdSecond = await handleZohoWebhook(zohoNoId, noIdHeader, `hdr_${STAMP}_b`);
  assert.equal(noIdSecond.duplicate, true, 'id-less Zoho delivery dedups on the body fingerprint');

  await db.query('DELETE FROM zoho_webhook_events WHERE event_id LIKE $1', ['%IDEMP%']);

  console.log('\n===== PAYMENT WEBHOOK IDEMPOTENCY SUITE: PASSED =====\n');
}

run()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('\n[FAIL] Payment webhook idempotency suite:', error);
    process.exit(1);
  });
