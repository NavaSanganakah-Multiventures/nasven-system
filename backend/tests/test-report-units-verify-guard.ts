/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * P0b regression: the browser-verify path (verifyCheckoutPayment in orders.service.ts)
 * must never flip a REFUNDED order back to PAID. A customer who was refunded can still
 * hold a valid checkout signature; replaying it must not restore the report units.
 * The fake db applies the order UPDATE with the SAME predicate the SQL text states, so
 * reverting the guard `status NOT IN ('PAID', 'REFUNDED')` to `<> 'PAID'` (or removing it)
 * makes this test fail. Secrets are generated at runtime.
 *
 * Run: NODE_ENV=test npx tsx backend/tests/test-report-units-verify-guard.ts
 */
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';

const pass = (m: string) => console.log(`[PASS] ${m}`);

async function main() {
  process.env.RAZORPAY_KEY_ID = `key_${randomBytes(6).toString('hex')}`;
  process.env.RAZORPAY_KEY_SECRET = randomBytes(24).toString('hex');
  const { db } = await import('../services/core-api/src/core/db/pool.ts');
  const { hmacSha256Hex } = await import('../services/core-api/src/modules/payments/payment-crypto.ts');
  const { razorpay } = await import('../services/core-api/src/modules/payments/razorpay.client.ts');
  const { verifyCheckoutPayment } = await import('../services/core-api/src/modules/payments/orders.service.ts');

  const user = randomUUID();
  const order = { id: randomUUID(), user_id: user, org_id: randomUUID(), product_ref: 'astro_deep_report', amount_paise: 49900, currency: 'INR', status: 'CREATED' };
  const gatewayOrder = `order_${randomBytes(8).toString('hex')}`;
  const gatewayPay = `pay_${randomBytes(8).toString('hex')}`;
  (db as any).query = async (sql: string) => {
    if (/FROM razorpay_orders\s+WHERE razorpay_order_id/.test(sql)) return { rows: [{ ...order }], rowCount: 1 };
    if (/^\s*UPDATE razorpay_orders/.test(sql) && /status = 'PAID'/.test(sql)) {
      // Apply exactly the predicate the statement declares.
      const notIn = /status NOT IN \('PAID', 'REFUNDED'\)/.test(sql);
      const notPaid = /status <> 'PAID'/.test(sql);
      const applies = notIn ? !['PAID', 'REFUNDED'].includes(order.status) : notPaid ? order.status !== 'PAID' : true;
      if (applies) order.status = 'PAID';
      return { rows: [], rowCount: applies ? 1 : 0 };
    }
    return { rows: [], rowCount: 1 };
  };
  (razorpay as any).fetchPayment = async () => ({ status: 'captured', amount: order.amount_paise, currency: 'INR' });
  const signature = await hmacSha256Hex(process.env.RAZORPAY_KEY_SECRET!, `${gatewayOrder}|${gatewayPay}`);
  const verify = () => verifyCheckoutPayment({ razorpayOrderId: gatewayOrder, razorpayPaymentId: gatewayPay, razorpaySignature: signature, userId: user });

  // Control: a CREATED order becomes PAID (the guard is not over-broad).
  await verify();
  assert.equal(order.status, 'PAID');
  pass('control: a valid signature pays a CREATED order');

  // A REFUNDED order stays REFUNDED even with a valid signature and a captured payment.
  order.status = 'REFUNDED';
  await verify();
  assert.equal(order.status, 'REFUNDED', 'browser verify must not revive a REFUNDED order');
  pass('browser verify never flips REFUNDED back to PAID');
}

main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
