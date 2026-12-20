/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Regression: consultation verify-payment must refuse BEFORE the gateway
 * when the caller cannot prove ownership or the order does not match.
 *
 * Covers the pre-gateway gates in verifyAppointmentPayment:
 *  1. wrong token -> 404 APPOINTMENT_NOT_FOUND
 *  2. appointment without an order -> 400 NO_PENDING_ORDER
 *  3. free appointment -> 400 FREE_CONSULTATION
 *  4. order id mismatch -> 400 ORDER_MISMATCH
 *  5. direct-priced amount mismatch -> 400 ORDER_MISMATCH
 * In every case no Razorpay network call may happen.
 *
 * Run: npx tsx backend/tests/test-consultation-verify-guards.ts
 */

import assert from 'node:assert/strict';

const APPT_ID = '11111111-1111-1111-1111-111111111111';
const ORDER_ID = '22222222-2222-2222-2222-222222222222';
const TOKEN = 'x'.repeat(32);

async function main() {
  const { db } = await import('../services/core-api/src/core/db/pool.ts');
  const { verifyAppointmentPayment } = await import(
    '../services/core-api/src/modules/astrology/consultations.admin.service.ts'
  );

  const prevKeyId = process.env.ASTROLOGY_RAZORPAY_KEY_ID;
  const prevSecret = process.env.ASTROLOGY_RAZORPAY_KEY_SECRET;
  process.env.ASTROLOGY_RAZORPAY_KEY_ID = 'rzp_test_verify_guards';
  process.env.ASTROLOGY_RAZORPAY_KEY_SECRET = 'test_secret';

  const appt = {
    id: APPT_ID,
    org_id: 'org_test',
    token: TOKEN,
    order_id: ORDER_ID,
    fee_paise: '150000',
    currency: 'INR',
    payment_status: 'PENDING',
    status: 'PENDING',
    product_code: null,
    preferred_date: '2026-12-20',
    preferred_slot: '10:00 AM',
    astrologer_id: null,
  };
  const order = {
    id: ORDER_ID,
    razorpay_order_id: 'order_test_123',
    product_ref: `appt_${APPT_ID}`,
    amount_paise: '150000',
    currency: 'INR',
    notes: { appointmentId: APPT_ID, pricing: 'direct' },
  };

  let appointmentRow: Record<string, unknown> | undefined = appt;
  let orderRow: Record<string, unknown> | undefined = order;
  const origQuery = db.query.bind(db);
  (db as any).query = async (sql: string) => {
    if (sql.includes('FROM astrology_appointments a')) return { rows: appointmentRow ? [appointmentRow] : [] };
    if (sql.includes('FROM razorpay_orders')) return { rows: orderRow ? [orderRow] : [] };
    return { rows: [] };
  };

  const payment = {
    razorpayOrderId: 'order_test_123',
    razorpayPaymentId: 'pay_test_123',
    razorpaySignature: 'not-a-real-signature',
  };
  const expectCode = async (promise: Promise<unknown>, code: string, label: string) => {
    await assert.rejects(promise, (err: { code?: string }) => {
      assert.equal(err.code, code, `${label}: expected ${code}`);
      return true;
    }, label);
    console.log(`[PASS] ${label}`);
  };

  try {
    await expectCode(
      verifyAppointmentPayment('org_test', APPT_ID, 'wrong-token', payment),
      'APPOINTMENT_NOT_FOUND',
      'wrong token is rejected before the gateway'
    );

    appointmentRow = { ...appt, order_id: null };
    await expectCode(
      verifyAppointmentPayment('org_test', APPT_ID, TOKEN, payment),
      'NO_PENDING_ORDER',
      'appointment without an order is rejected'
    );

    appointmentRow = { ...appt, fee_paise: '0' };
    await expectCode(
      verifyAppointmentPayment('org_test', APPT_ID, TOKEN, payment),
      'FREE_CONSULTATION',
      'free appointment needs no payment'
    );

    appointmentRow = appt;
    await expectCode(
      verifyAppointmentPayment('org_test', APPT_ID, TOKEN, { ...payment, razorpayOrderId: 'order_other' }),
      'ORDER_MISMATCH',
      'order id mismatch is rejected'
    );

    orderRow = { ...order, amount_paise: '100000' };
    await expectCode(
      verifyAppointmentPayment('org_test', APPT_ID, TOKEN, payment),
      'ORDER_MISMATCH',
      'underpaid direct-priced order is rejected'
    );

    console.log('\n===== VERIFY GUARDS: 5 passed, 0 failed =====\n');
  } finally {
    (db as any).query = origQuery;
    if (prevKeyId === undefined) delete process.env.ASTROLOGY_RAZORPAY_KEY_ID;
    else process.env.ASTROLOGY_RAZORPAY_KEY_ID = prevKeyId;
    if (prevSecret === undefined) delete process.env.ASTROLOGY_RAZORPAY_KEY_SECRET;
    else process.env.ASTROLOGY_RAZORPAY_KEY_SECRET = prevSecret;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
