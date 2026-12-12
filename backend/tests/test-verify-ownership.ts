/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Regression: checkout verification must be scoped to the owning user.
 *
 * A valid (orderId, paymentId, signature) triple belongs to whoever paid —
 * replaying it from a different account must not mark the payment as verified
 * (and leak the order ref/product code in the response). The lookup filters
 * by user_id when one is supplied.
 *
 * Run: npx tsx backend/tests/test-verify-ownership.ts
 */

import assert from 'node:assert/strict';
import crypto from 'node:crypto';

const OWNER = '11111111-1111-1111-1111-111111111111';
const OTHER = '22222222-2222-2222-2222-222222222222';
const ORDER_ID = 'order_TESTownership001';
const PAYMENT_ID = 'pay_TESTownership001';

async function main() {
  const { db } = await import('../services/core-api/src/core/db/pool.ts');
  const { verifyCheckoutPayment } = await import(
    '../services/core-api/src/modules/payments/orders.service.ts'
  );

  const prevKeyId = process.env.ASTROLOGY_RAZORPAY_KEY_ID;
  const prevSecret = process.env.ASTROLOGY_RAZORPAY_KEY_SECRET;
  process.env.ASTROLOGY_RAZORPAY_KEY_ID = 'rzp_test_ownership';
  process.env.ASTROLOGY_RAZORPAY_KEY_SECRET = 'test_secret';

  const signature = crypto
    .createHmac('sha256', 'test_secret')
    .update(`${ORDER_ID}|${PAYMENT_ID}`)
    .digest('hex');

  const origQuery = db.query.bind(db);
  (db as any).query = async (sql: string, params: unknown[] = []) => {
    if (sql.includes('FROM razorpay_orders')) {
      const scopedUser = params[1];
      if (scopedUser && scopedUser !== OWNER) return { rows: [] };
      return {
        rows: [
          {
            id: '33333333-3333-3333-3333-333333333333',
            user_id: OWNER,
            org_id: null,
            product_ref: 'astro_deep_report',
            amount_paise: 99900,
            currency: 'INR',
          },
        ],
      };
    }
    return { rows: [] };
  };

  try {
    // Another account presenting the owner's triple must be rejected before
    // any gateway call (the scoped lookup finds no order).
    await assert.rejects(
      () =>
        verifyCheckoutPayment({
          razorpayOrderId: ORDER_ID,
          razorpayPaymentId: PAYMENT_ID,
          razorpaySignature: signature,
          account: 'astrology',
          userId: OTHER,
        }),
      /Order not found/,
      'a different user must not verify someone elses order'
    );
    console.log('[PASS] verify rejects another users order (ownership scope)');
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
