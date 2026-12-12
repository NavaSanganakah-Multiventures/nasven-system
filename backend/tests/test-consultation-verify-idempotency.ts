/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Regression: verify-payment must be idempotent.
 *
 * A retried browser callback (double tap, network retry) previously re-ran the
 * whole verification and sent a second confirmation mail/push. A PAID
 * appointment must now short-circuit before any order read or gateway call.
 *
 * Run: npx tsx backend/tests/test-consultation-verify-idempotency.ts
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
  process.env.ASTROLOGY_RAZORPAY_KEY_ID = 'rzp_test_idempotency';
  process.env.ASTROLOGY_RAZORPAY_KEY_SECRET = 'test_secret';

  const origQuery = db.query.bind(db);
  let orderReads = 0;

  (db as any).query = async (sql: string) => {
    if (sql.includes('FROM astrology_appointments a')) {
      return {
        rows: [
          {
            id: APPT_ID,
            org_id: 'org_test',
            token: TOKEN,
            order_id: ORDER_ID,
            fee_paise: '150000',
            currency: 'INR',
            payment_status: 'PAID',
            status: 'CONFIRMED',
            product_code: null,
            preferred_date: '2026-12-20',
            preferred_slot: '10:00 AM',
            astrologer_id: null,
          },
        ],
      };
    }
    orderReads += 1;
    return { rows: [] };
  };

  try {
    // Garbage signature: an already-PAID appointment must not touch it.
    const result = await verifyAppointmentPayment('org_test', APPT_ID, TOKEN, {
      razorpayOrderId: 'order_should_not_be_read',
      razorpayPaymentId: 'pay_should_not_be_read',
      razorpaySignature: 'not-a-real-signature',
    });

    assert.equal(result.payment_status, 'PAID', 'already-paid appointment is returned as PAID');
    assert.equal(result.fee_paise, 150000, 'fee_paise is normalised to a number');
    assert.equal(orderReads, 0, 'no order read / gateway call happens on a replay');
    console.log('[PASS] replayed verification short-circuits on a PAID appointment');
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
