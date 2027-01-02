/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * P0b refund webhooks on a REAL PostgreSQL. The real handleRazorpayWebhook and
 * handleZohoWebhook (runtime-generated secrets, correctly signed bodies) are called
 * twice in sequence and in parallel with the SAME body: one effect only (status REFUNDED,
 * refunded_at set once, one idempotency row). A later signed payment-captured / paid
 * event never revives the order, and the next export is 402.
 *   - DATABASE_URL unset locally: prints SKIP and exits 0. With CI=true: FAILS.
 * Needs the migrated database (CI step "Apply migrations").
 *
 * Run: DATABASE_URL=... npx tsx backend/tests/test-report-units-pg-webhooks.ts
 */
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { pgGate, pgWorld } from './report-units-pg-helper';

const pass = (m: string) => console.log(`[PASS] ${m}`);

async function main() {
  if (!pgGate('test-report-units-pg-webhooks')) return;
  const w = await pgWorld();
  const { handleRazorpayWebhook } = await import('../services/core-api/src/modules/payments/razorpay.webhook.ts');
  const { handleZohoWebhook } = await import('../services/core-api/src/modules/payments/zoho.webhook.ts');
  const events = async (table: 'razorpay_webhook_events' | 'zoho_webhook_events', key: string) =>
    Number((await w.q(`SELECT COUNT(*) AS n FROM ${table} WHERE event_id = $1`, [key])).rows[0].n);
  const refused = async (org: string, user: string) => {
    const r: any = await w.create(org, user);
    return !r.ok && r.status === 402 && r.code === 'PAYMENT_REQUIRED';
  };

  // ---- Razorpay ----
  {
    const { org, users: [user, other] } = await w.newOrgWithUsers(2);
    const pay = await w.addPayment('razorpay_orders', org, user);
    const bystander = await w.addPayment('razorpay_orders', org, other);
    assert.ok((await w.create(org, user) as any).ok, 'export works before the refund');
    const entity = { id: `pay_${randomBytes(6).toString('hex')}`, order_id: pay.gatewayId, amount: pay.amount, currency: 'INR', status: 'refunded', amount_refunded: pay.amount };
    const raw = w.rzpRaw('refund.processed', { payment: { entity }, refund: { entity: { id: `rfnd_${randomBytes(6).toString('hex')}`, payment_id: entity.id, amount: pay.amount, status: 'processed' } } });
    const sig = await w.rzpSign(raw);
    // Bad signature first: rejected, no row, no change.
    assert.equal((await handleRazorpayWebhook(raw, '0'.repeat(64), undefined, 'platform')).accepted, false);
    assert.equal((await handleRazorpayWebhook(raw, undefined, undefined, 'platform')).accepted, false);
    assert.equal((await w.row('razorpay_orders', pay.id)).status, 'PAID');
    // Same body: 6 in parallel.
    const out = await Promise.all(Array.from({ length: 6 }, () => handleRazorpayWebhook(raw, sig, undefined, 'platform')));
    assert.ok(out.every((o) => o.accepted), 'all deliveries are accepted');
    assert.equal(out.filter((o) => !o.duplicate).length, 1, 'exactly one delivery has the effect');
    const after = await w.row('razorpay_orders', pay.id);
    assert.equal(after.status, 'REFUNDED');
    assert.ok(after.refunded_at, 'refunded_at set');
    assert.equal(after.used, 1, 'a refund never decrements used');
    assert.equal(await events('razorpay_webhook_events', `sig:${sig.slice(0, 40)}`), 1, 'one idempotency row');
    // Replay: no second effect.
    const again = await handleRazorpayWebhook(raw, sig, undefined, 'platform');
    assert.equal(again.duplicate, true);
    const later = await w.row('razorpay_orders', pay.id);
    assert.equal(new Date(later.refunded_at).getTime(), new Date(after.refunded_at).getTime(), 'refunded_at written once');
    assert.equal((await w.row('razorpay_orders', bystander.id)).status, 'PAID', "another user's order is untouched");
    assert.equal(await refused(org, user), true, 'next export is 402');
    assert.ok((await w.create(org, other) as any).ok, 'the other user still exports');
    // Late signed paid events do not revive the order (each one is a NEW signed body).
    const captured = w.rzpRaw('payment.captured', { payment: { entity: { id: entity.id, order_id: pay.gatewayId, amount: pay.amount, currency: 'INR', status: 'captured' } } });
    const paid = w.rzpRaw('order.paid', {
      payment: { entity: { id: entity.id, order_id: pay.gatewayId, amount: pay.amount, currency: 'INR', status: 'captured' } },
      order: { entity: { id: pay.gatewayId, amount_paid: pay.amount, currency: 'INR' } },
    });
    for (const body of [captured, paid]) {
      const r = await handleRazorpayWebhook(body, await w.rzpSign(body), undefined, 'platform');
      assert.ok(r.accepted && !r.duplicate, r.reason);
    }
    const end = await w.row('razorpay_orders', pay.id);
    assert.equal(end.status, 'REFUNDED', 'a late paid event does not revive the order');
    assert.ok(end.refunded_at);
    assert.equal(await refused(org, user), true);
    pass('razorpay: refund replayed in parallel and in sequence has a single effect; late captured/paid never revive');

    // Refund racing a capture on a not yet paid order: REFUNDED always wins, whatever the order.
    const racing = await w.addPayment('razorpay_orders', org, user, 'CREATED');
    const cap = w.rzpRaw('payment.captured', { payment: { entity: { id: `pay_${randomBytes(6).toString('hex')}`, order_id: racing.gatewayId, amount: racing.amount, currency: 'INR', status: 'captured' } } });
    const rf = w.rzpRaw('payment.refunded', { payment: { entity: { id: `pay_${randomBytes(6).toString('hex')}`, order_id: racing.gatewayId, amount: racing.amount, amount_refunded: racing.amount, status: 'refunded' } } });
    await Promise.all([
      handleRazorpayWebhook(cap, await w.rzpSign(cap), undefined, 'platform'),
      handleRazorpayWebhook(rf, await w.rzpSign(rf), undefined, 'platform'),
    ]);
    // A capture that lands after the refund is a no-op too.
    const cap2 = w.rzpRaw('payment.captured', { payment: { entity: { id: `pay_${randomBytes(6).toString('hex')}`, order_id: racing.gatewayId, amount: racing.amount, currency: 'INR', status: 'captured' } } });
    const late = await handleRazorpayWebhook(cap2, await w.rzpSign(cap2), undefined, 'platform');
    assert.ok(late.accepted && !late.duplicate, late.reason);
    assert.equal((await w.row('razorpay_orders', racing.id)).status, 'REFUNDED');
    pass('razorpay: capture racing a refund never ends PAID');
  }

  // ---- Zoho ----
  {
    const { org, users: [user, other] } = await w.newOrgWithUsers(2);
    const pay = await w.addPayment('zoho_payment_sessions', org, user);
    const bystander = await w.addPayment('zoho_payment_sessions', org, other);
    assert.ok((await w.create(org, user) as any).ok);
    const eventId = randomUUID();
    const raw = w.zohoRaw('refund.succeeded', { refund: { refund_id: `zr_${randomBytes(6).toString('hex')}`, payment_id: pay.paymentId, amount: pay.amount / 100 } }, eventId);
    const header = await w.zohoSign(raw);
    assert.equal((await handleZohoWebhook(raw, `t=1,v=${'0'.repeat(64)}`, undefined).catch(() => ({ accepted: false }))).accepted, false);
    assert.equal((await handleZohoWebhook(raw, undefined, undefined)).accepted, false);
    assert.equal((await w.row('zoho_payment_sessions', pay.id)).status, 'PAID');
    const out = await Promise.all(Array.from({ length: 6 }, () => handleZohoWebhook(raw, header, undefined)));
    assert.ok(out.every((o) => o.accepted));
    assert.equal(out.filter((o) => !o.duplicate).length, 1, 'exactly one delivery has the effect');
    const after = await w.row('zoho_payment_sessions', pay.id);
    assert.equal(after.status, 'REFUNDED');
    assert.ok(after.refunded_at);
    assert.equal(after.used, 1);
    assert.equal(await events('zoho_webhook_events', `zevt:${eventId}`), 1, 'one idempotency row');
    assert.equal((await handleZohoWebhook(raw, header, undefined)).duplicate, true);
    const later = await w.row('zoho_payment_sessions', pay.id);
    assert.equal(new Date(later.refunded_at).getTime(), new Date(after.refunded_at).getTime(), 'refunded_at written once');
    assert.equal((await w.row('zoho_payment_sessions', bystander.id)).status, 'PAID');
    assert.equal(await refused(org, user), true, 'next export is 402');
    // Late signed payment.succeeded (new event id) and payment.failed do not revive the session.
    const data = { payment: { payment_id: pay.paymentId, payments_session_id: pay.gatewayId, amount: pay.amount / 100 } };
    for (const type of ['payment.succeeded', 'payment_session.paid', 'payment.failed']) {
      const body = w.zohoRaw(type, data);
      const r = await handleZohoWebhook(body, await w.zohoSign(body), undefined);
      assert.ok(r.accepted && !r.duplicate, `${type} accepted`);
    }
    const end = await w.row('zoho_payment_sessions', pay.id);
    assert.equal(end.status, 'REFUNDED', 'a late paid event does not revive the session');
    assert.ok(end.refunded_at);
    assert.equal(await refused(org, user), true);
    pass('zoho: refund replayed in parallel and in sequence has a single effect; late paid/failed never revive');
  }
}

main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
