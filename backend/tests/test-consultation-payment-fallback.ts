/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Regression: marketplace consultation checkout without a payment_products row.
 *
 * Astrologer-portal services have product_code = NULL. Checkout used to throw
 * PAYMENT_NOT_CONFIGURED (503); it must now create an order priced from the
 * appointment's own server-side fee_paise, and verify-payment must reconcile
 * the order via the stored appointment link.
 *
 * Run: npx tsx backend/tests/test-consultation-payment-fallback.ts
 */

import assert from 'node:assert/strict';

const APPT_ID = '11111111-1111-1111-1111-111111111111';
// Built at runtime so the repository has no token-shaped literal (gitleaks).
const APPT_TOKEN = 'x'.repeat(32);
const ORDER_ID = '22222222-2222-2222-2222-222222222222';
const RZP_ORDER = 'order_TESTfallback001';
const RZP_PAYMENT = 'pay_TESTfallback001';
const FEE_PAISE = 150000;
const apptRow = {
  id: APPT_ID,
  org_id: 'org_test',
  service_id: null,
  astrologer_id: 'astro_1',
  astrologer_service_id: 'asvc_1',
  user_id: null,
  order_id: null as string | null,
  token: APPT_TOKEN,
  payment_status: 'PENDING',
  status: 'PENDING',
  fee_paise: FEE_PAISE,
  currency: 'INR',
  preferred_date: '2026-12-20',
  preferred_slot: '10:00 AM',
  product_code: null,
  service_title: 'ज्योतिषी परामर्श',
  admin_notes: null as string | null,
  confirmed_at: null as string | null,
  meeting_link: null as string | null,
};

const insertedOrderRow = { id: ORDER_ID };

async function main() {
  const { db } = await import('../services/core-api/src/core/db/pool.ts');
  const {
    createAppointmentCheckout,
    verifyAppointmentPayment,
  } = await import(
    '../services/core-api/src/modules/astrology/consultations.admin.service.ts'
  );

  let passed = 0;
  const origQuery = db.query.bind(db);
  const createdOrders: Array<{ product_ref: string; amount_paise: number; notes: unknown }> = [];
  const updatedAppointments: string[] = [];
  const razorpayOrderCalls: Array<{
    amountPaise: number;
    currency: string;
    notes: Record<string, string>;
  }> = [];
  const prevKeyId = process.env.ASTROLOGY_RAZORPAY_KEY_ID;
  const prevKeySecret = process.env.ASTROLOGY_RAZORPAY_KEY_SECRET;

  // Real crypto: compute the valid checkout signature with the test secret so
  // the full verification path (signature + amount guard) runs for real.
  const cryptoModule = await import('../services/core-api/src/modules/payments/payment-crypto.ts');
  process.env.ASTROLOGY_RAZORPAY_KEY_SECRET = 'test_secret';
  const validSignature = await cryptoModule.hmacSha256Hex(
    'test_secret',
    `${RZP_ORDER}|${RZP_PAYMENT}`
  );

  // Mock the Razorpay module so no network call happens.
  const rzpModule = await import('../services/core-api/src/modules/payments/razorpay.client.ts');
  (rzpModule.razorpay as any).createOrder = async (input: any) => {
    razorpayOrderCalls.push(JSON.parse(JSON.stringify(input)));
    return { id: RZP_ORDER, status: 'created', amount: input.amountPaise };
  };
  (rzpModule.razorpay as any).fetchPayment = async () => ({
    id: RZP_PAYMENT,
    status: 'captured',
    amount: FEE_PAISE,
    currency: 'INR',
  });

  // Env for the astrology account so razorpayConfigured() is true.
  process.env.ASTROLOGY_RAZORPAY_KEY_ID = 'rzp_test_astrology';
  process.env.ASTROLOGY_RAZORPAY_KEY_SECRET = 'test_secret';

  // Mock db.query: appointment lookups return the marketplace row; order
  // inserts/updates/verify lookups are recorded for assertions.
  (db as any).query = async (sql: string, params: unknown[] = []) => {
    if (sql.includes('FROM astrology_appointments a') && sql.includes('COALESCE')) {
      return { rows: [{ ...apptRow, order_id: ORDER_ID }] };
    }
    if (sql.includes("INSERT INTO razorpay_orders")) {
      createdOrders.push({
        product_ref: String(params[2]),
        amount_paise: Number(params[3]),
        notes: params[6],
      });
      return { rows: [insertedOrderRow] };
    }
    if (sql.includes('UPDATE razorpay_orders') && sql.includes('razorpay_order_id = $2')) {
      return { rows: [] };
    }
    if (sql.includes('UPDATE astrology_appointments') && sql.includes('order_id = $3')) {
      updatedAppointments.push(String(params[2]));
      return { rows: [] };
    }
    if (sql.includes('FROM razorpay_orders') && sql.includes('id = $1 AND org_id = $2')) {
      // verifyAppointmentPayment order reconciliation lookup
      return {
        rows: [
          {
            id: ORDER_ID,
            razorpay_order_id: RZP_ORDER,
            product_ref: `appt_${APPT_ID}`,
            amount_paise: FEE_PAISE,
            currency: 'INR',
            notes: {
              source: 'astrology_consultation',
              appointmentId: APPT_ID,
              pricing: 'direct',
            },
          },
        ],
      };
    }
    if (sql.includes('FROM razorpay_orders') && sql.includes('razorpay_order_id = $1')) {
      // verifyCheckoutPayment order lookup
      return {
        rows: [
          {
            id: ORDER_ID,
            user_id: null,
            org_id: 'org_test',
            product_ref: `appt_${APPT_ID}`,
            amount_paise: FEE_PAISE,
            currency: 'INR',
          },
        ],
      };
    }
    if (sql.includes('INSERT INTO razorpay_payments')) return { rows: [] };
    if (sql.includes("SET status = 'PAID'")) return { rows: [] };
    if (sql.includes('FROM users') || sql.includes('FROM organizations')) return { rows: [] };
    if (sql.includes('FROM astrology_appointments') && sql.includes('id <> $4')) {
      return { rows: [] }; // findSlotClash
    }
    if (sql.includes('UPDATE astrology_appointments SET payment_status')) {
      return { rows: [{ ...apptRow, payment_status: 'PAID', order_id: ORDER_ID }] };
    }
    if (sql.includes('billing')) return { rows: [] };
    return { rows: [] };
  };

  try {
    // 1. Checkout succeeds for a product-less marketplace appointment.
    const order = await createAppointmentCheckout('org_test', APPT_ID, APPT_TOKEN);
    assert.equal(order.amountPaise, FEE_PAISE, 'order amount must equal the appointment fee');
    assert.equal(
      createdOrders[0]?.product_ref,
      `appt_${APPT_ID}`,
      'order product_ref must fall back to appt_<id>'
    );
    assert.ok(razorpayOrderCalls[0], 'a Razorpay order must have been created');
    assert.equal(razorpayOrderCalls[0].amountPaise, FEE_PAISE);
    assert.equal(razorpayOrderCalls[0].currency, 'INR');
    assert.equal(razorpayOrderCalls[0].notes.appointmentId, APPT_ID);
    assert.equal(razorpayOrderCalls[0].notes.pricing, 'direct');
    assert.equal(razorpayOrderCalls[0].notes.token, undefined, 'the token must never reach Razorpay');
    assert.equal(updatedAppointments[0], ORDER_ID, 'appointment must link the order');
    console.log('[PASS] marketplace checkout works without a payment_products row');
    passed++;

    // 2. Verify-payment reconciles the appt_<id> product_ref end to end.
    const paid = await verifyAppointmentPayment('org_test', APPT_ID, APPT_TOKEN, {
      razorpayOrderId: RZP_ORDER,
      razorpayPaymentId: RZP_PAYMENT,
      razorpaySignature: validSignature,
    });
    assert.equal(paid.payment_status, 'PAID');
    console.log('[PASS] verify-payment reconciles the appt_<id> product_ref');
    passed++;

    // 3. Linked-product appointments keep the catalogue path.
    const linkedAppt = { ...apptRow, product_code: 'astro_consult_kundli', service_title: null };
    (db as any).query = async (sql: string, params: unknown[] = []) => {
      if (sql.includes('FROM astrology_appointments a') && sql.includes('COALESCE')) {
        return { rows: [{ ...linkedAppt, order_id: null }] };
      }
      if (sql.includes('INSERT INTO razorpay_orders')) {
        createdOrders.push({ product_ref: String(params[2]), amount_paise: Number(params[3]), notes: params[6] });
        return { rows: [insertedOrderRow] };
      }
      if (sql.includes('UPDATE astrology_appointments') && sql.includes('order_id = $3')) {
        return { rows: [] };
      }
      return { rows: [] };
    };
    // Catalogue product exists and is ACTIVE.
    const origQuery2 = (db as any).query;
    (db as any).query = async (sql: string, params: unknown[] = []) => {
      if (sql.includes('FROM payment_products')) {
        return { rows: [{ product_code: 'astro_consult_kundli', name: 'Kundli consult', amount_paise: 110000, currency: 'INR' }] };
      }
      return origQuery2(sql, params);
    };
    const linkedOrder = await createAppointmentCheckout('org_test', APPT_ID, APPT_TOKEN);
    assert.equal(linkedOrder.amountPaise, 110000, 'linked product uses the catalogue price');
    assert.equal(createdOrders[createdOrders.length - 1]?.product_ref, 'astro_consult_kundli');
    console.log('[PASS] linked-product appointments still use the catalogue price');
    passed++;

    // 4. A paid appointment refuses re-checkout.
    let threw: unknown = null;
    (db as any).query = async (sql: string) => {
      if (sql.includes('FROM astrology_appointments a') && sql.includes('COALESCE')) {
        return { rows: [{ ...apptRow, payment_status: 'PAID', product_code: null }] };
      }
      return { rows: [] };
    };
    try {
      await createAppointmentCheckout('org_test', APPT_ID, APPT_TOKEN);
    } catch (err) {
      threw = err;
    }
    assert.ok(threw instanceof Error && (threw as { code?: string }).code === 'ALREADY_PAID');
    console.log('[PASS] paid appointments refuse duplicate checkout (ALREADY_PAID)');
    passed++;

    console.log(`\n${passed} passed, 0 failed`);
  } finally {
    (db as any).query = origQuery;
    // Restore, never delete: a real local run may have real keys in env.
    if (prevKeyId === undefined) delete process.env.ASTROLOGY_RAZORPAY_KEY_ID;
    else process.env.ASTROLOGY_RAZORPAY_KEY_ID = prevKeyId;
    if (prevKeySecret === undefined) delete process.env.ASTROLOGY_RAZORPAY_KEY_SECRET;
    else process.env.ASTROLOGY_RAZORPAY_KEY_SECRET = prevKeySecret;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
