/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Consultation payment webhook tests (real DB).
 *
 * The webhook is the source of truth for a payment: the browser callback may
 * never arrive (the user closes the tab right after paying). Before this
 * change only the browser callback marked the appointment as paid, so a paid
 * consultation could stay PENDING forever.
 *
 * Run (real DB): USE_REAL_DB=true npx tsx backend/tests/test-consultation-payment-webhook.ts
 */

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { db } from '../services/core-api/src/core/db/pool';
import { handleRazorpayWebhook } from '../services/core-api/src/modules/payments/razorpay.webhook';

const SECRET = 'ci_webhook_secret_consultation';
const STAMP = Date.now();

function sign(secret: string, rawBody: string): string {
  return crypto.createHmac('sha256', secret).update(rawBody, 'utf8').digest('hex');
}

async function run(): Promise<void> {
  console.log('\n===== RUNNING CONSULTATION PAYMENT WEBHOOK SUITE =====\n');
  process.env.ASTROLOGY_RAZORPAY_WEBHOOK_SECRET = SECRET;

  const orgRes = await db.query<{ org_id: string }>('SELECT org_id FROM organizations LIMIT 1');
  const orgId = orgRes.rows[0]?.org_id;
  if (!orgId) {
    console.log('[SKIP] no organization in this database — consultation webhook check skipped');
    console.log('\n===== CONSULTATION PAYMENT WEBHOOK SUITE: SKIPPED =====\n');
    return;
  }

  // A consultation order (one_time) + the appointment that owns it.
  const orderRes = await db.query<{ id: string }>(
    `INSERT INTO razorpay_orders
       (org_id, product_kind, product_ref, amount_paise, currency, receipt, notes)
     VALUES ($1, 'one_time', 'consultation_test_product', 250000, 'INR', $2, '{}'::jsonb)
     RETURNING id`,
    [orgId, `rcpt_wh_${STAMP}`]
  );
  const orderId = String(orderRes.rows[0].id);
  const razorpayOrderId = `order_WH_${STAMP}`;

  await db.query(
    `UPDATE razorpay_orders SET razorpay_order_id = $2 WHERE id = $1`,
    [orderId, razorpayOrderId]
  );

  const apptRes = await db.query<{ id: string }>(
    `INSERT INTO astrology_appointments
       (org_id, token, consultation_mode, status, payment_status, fee_paise,
        client_name, phone, preferred_date, preferred_slot, order_id)
     VALUES ($1, $2, 'call', 'PENDING', 'PENDING', 250000, 'Webhook Tester', '+919999999999',
             CURRENT_DATE, '11:00 AM', $3)
     RETURNING id`,
    [orgId, `WH_APPT_${STAMP}`, orderId]
  );
  const appointmentId = String(apptRes.rows[0].id);

  const rawBody = JSON.stringify({
    event: 'payment.captured',
    payload: {
      payment: {
        entity: {
          id: `pay_WH_${STAMP}`,
          order_id: razorpayOrderId,
          amount: 250000,
          currency: 'INR',
          status: 'captured',
        },
      },
    },
  });

  // The webhook marks the appointment paid and confirmed.
  const outcome = await handleRazorpayWebhook(rawBody, sign(SECRET, rawBody), `evt_wh_${STAMP}`, 'astrology');
  assert.equal(outcome.accepted, true, `Webhook accepted (reason: ${outcome.reason ?? 'none'})`);

  const after = await db.query<{ payment_status: string; status: string }>(
    'SELECT payment_status, status FROM astrology_appointments WHERE id = $1',
    [appointmentId]
  );
  assert.equal(after.rows[0]?.payment_status, 'PAID', 'Appointment is marked PAID by the webhook');
  assert.equal(after.rows[0]?.status, 'CONFIRMED', 'Appointment is CONFIRMED by the webhook');

  const orderAfter = await db.query<{ status: string }>(
    'SELECT status FROM razorpay_orders WHERE id = $1',
    [orderId]
  );
  assert.equal(orderAfter.rows[0]?.status, 'PAID', 'The order itself is PAID');

  // A replay does not double-apply anything.
  const replay = await handleRazorpayWebhook(rawBody, sign(SECRET, rawBody), `evt_wh_replay_${STAMP}`, 'astrology');
  assert.equal(replay.duplicate, true, 'Replayed webhook is a duplicate');

  // Cleanup.
  await db.query('DELETE FROM astrology_appointments WHERE id = $1', [appointmentId]);
  await db.query('DELETE FROM razorpay_payments WHERE razorpay_order_id = $1', [razorpayOrderId]);
  await db.query('DELETE FROM razorpay_webhook_events WHERE payload::text LIKE $1', [`%pay_WH_${STAMP}%`]);
  await db.query('DELETE FROM razorpay_orders WHERE id = $1', [orderId]);

  console.log('\n===== CONSULTATION PAYMENT WEBHOOK SUITE: PASSED =====\n');
}

run()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('\n[FAIL] Consultation payment webhook suite:', error);
    process.exit(1);
  });
