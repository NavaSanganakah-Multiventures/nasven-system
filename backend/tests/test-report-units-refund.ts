/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * P0b: refund webhooks (Razorpay and Zoho) revoke the report entitlement, and a late
 * paid event can never revive a REFUNDED payment. The REAL webhook handlers and
 * createReportJob run against report-units-model.ts. Secrets are generated at runtime
 * and bodies are signed with the same HMAC helpers the handlers use.
 *
 * Run: NODE_ENV=test npx tsx backend/tests/test-report-units-refund.ts
 */
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { World, type Pay } from './report-units-model';
import { astrologyKey, randomSha256 } from './job-callback-helper';

const pass = (m: string) => console.log(`[PASS] ${m}`);

async function main() {
  process.env.RAZORPAY_WEBHOOK_SECRET = randomBytes(24).toString('hex');
  process.env.ZOHO_PAYMENTS_WEBHOOK_SECRET = randomBytes(24).toString('hex');
  const rzpSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  const zohoSecret = process.env.ZOHO_PAYMENTS_WEBHOOK_SECRET;

  const { db } = await import('../services/core-api/src/core/db/pool.ts');
  const { hmacSha256Hex } = await import('../services/core-api/src/modules/payments/payment-crypto.ts');
  const { handleRazorpayWebhook } = await import('../services/core-api/src/modules/payments/razorpay.webhook.ts');
  const { handleZohoWebhook } = await import('../services/core-api/src/modules/payments/zoho.webhook.ts');
  const { createReportJob } = await import('../services/core-api/src/modules/jobs/jobs.create.ts');
  const { finalizeWorkerCallback } = await import('../services/core-api/src/modules/jobs/jobs.callback.ts');

  let w = new World();
  (db as any).query = (s: string, p?: unknown[]) => w.query(s, p);
  const org = randomUUID();
  const [alice, bob] = [randomUUID(), randomUUID()];
  const reset = () => { w = new World(); };
  const run = (user: string) =>
    createReportJob({ jobType: 'ASTROLOGY_DEEP_REPORT', payload: {}, userId: user, claimedOrgId: org, superAdmin: false },
      { transaction: (work: any) => w.transaction(work), dispatch: async () => true } as never);
  const blocked = async (user: string) => {
    const r: any = await run(user);
    return !r.ok && r.status === 402 && r.code === 'PAYMENT_REQUIRED';
  };

  // Signed deliveries.
  const rzp = async (event: string, payload: Record<string, unknown>, secret = rzpSecret, sigOverride?: string) => {
    const raw = JSON.stringify({ event, payload });
    return handleRazorpayWebhook(raw, sigOverride ?? (await hmacSha256Hex(secret, raw)), undefined, 'platform');
  };
  const zoho = async (type: string, data: Record<string, unknown>, eventId = randomUUID(), secret = zohoSecret, bad = false) => {
    const raw = JSON.stringify({ event_id: eventId, event_type: type, event_data: data });
    const ts = String(Math.floor(Date.now() / 1000));
    const sig = await hmacSha256Hex(secret, `${ts}.${raw}`);
    return handleZohoWebhook(raw, `t=${ts},v=${bad ? '0'.repeat(64) : sig}`, undefined);
  };
  const rzpPay = (o: Pay, extra: Record<string, unknown> = {}) => ({ id: `pay_${o.gatewayId}`, order_id: o.gatewayId, amount: o.amountPaise, currency: 'INR', status: 'captured', ...extra });
  const zSession = (s: Pay) => ({ payment: { payment_id: s.paymentId ?? `zp_${s.gatewayId}`, payments_session_id: s.gatewayId, amount: s.amountPaise / 100 } });

  // 1. Razorpay refund.processed (full) revokes: next export 402, replay is a no-op.
  reset();
  let o = w.addPay('razorpay_orders', alice);
  const other = w.addPay('razorpay_orders', bob);
  assert.ok((await run(alice) as any).ok, 'export works before the refund');
  const body = { payment: { entity: rzpPay(o, { amount_refunded: o.amountPaise, status: 'refunded' }) }, refund: { entity: { id: 'rfnd_1', payment_id: `pay_${o.gatewayId}`, amount: o.amountPaise, status: 'processed' } } };
  const raw1 = JSON.stringify({ event: 'refund.processed', payload: body });
  const sig1 = await hmacSha256Hex(rzpSecret, raw1);
  const first = await handleRazorpayWebhook(raw1, sig1, undefined, 'platform');
  assert.equal(first.accepted && !first.duplicate, true, first.reason);
  assert.equal(o.status, 'REFUNDED');
  assert.ok(o.refundedAt, 'refunded_at set');
  assert.equal(await blocked(alice), true, 'next export is 402');
  assert.equal(o.used, 1, 'a refund never decrements used');
  const stamp = o.refundedAt;
  const replay = await handleRazorpayWebhook(raw1, sig1, undefined, 'platform');
  assert.equal(replay.duplicate, true);
  assert.equal(o.refundedAt, stamp, 'replay has no second effect');
  assert.equal(other.status, 'PAID');
  assert.ok((await run(bob) as any).ok, "another user's order is unaffected");
  pass('razorpay refund.processed revokes, blocks the next export, replay is idempotent, other user unaffected');

  // 2. Razorpay payment.refunded without order_id: resolved through the stored payment id.
  reset();
  o = w.addPay('razorpay_orders', alice);
  await rzp('payment.captured', { payment: { entity: rzpPay(o) } });
  const res2 = await rzp('payment.refunded', { payment: { entity: { id: `pay_${o.gatewayId}`, amount: o.amountPaise, amount_refunded: o.amountPaise, status: 'refunded' } } });
  assert.ok(res2.accepted, res2.reason);
  assert.equal(o.status, 'REFUNDED');
  assert.equal(await blocked(alice), true);
  pass('razorpay payment.refunded resolves the order via payment id');

  // 3. Partial refund is ignored: the buyer keeps the units.
  reset();
  o = w.addPay('razorpay_orders', alice);
  await rzp('refund.processed', { payment: { entity: rzpPay(o, { amount_refunded: 1000 }) }, refund: { entity: { id: 'r', payment_id: 'p', amount: 1000, status: 'processed' } } });
  assert.equal(o.status, 'PAID');
  assert.equal(o.refundedAt, null);
  assert.ok((await run(alice) as any).ok);
  pass('partial refund does not revoke');

  // 4. Invalid or missing signature: rejected, nothing changes (both gateways).
  reset();
  o = w.addPay('razorpay_orders', alice);
  const z4 = w.addPay('zoho_payment_sessions', alice, { paymentId: 'zp_4' });
  const refundBody = { payment: { entity: rzpPay(o, { amount_refunded: o.amountPaise, status: 'refunded' }) } };
  const bad1 = await rzp('payment.refunded', refundBody, randomBytes(16).toString('hex'));
  const bad2 = await rzp('payment.refunded', refundBody, rzpSecret, '0'.repeat(64));
  const bad3 = await handleRazorpayWebhook(JSON.stringify({ event: 'payment.refunded', payload: refundBody }), undefined, undefined, 'platform');
  assert.ok(!bad1.accepted && !bad2.accepted && !bad3.accepted);
  const zdata = { refund: { refund_id: 'zr1', payment_id: 'zp_4', amount: z4.amountPaise / 100 } };
  const zbad = await zoho('refund.succeeded', zdata, randomUUID(), zohoSecret, true);
  const zwrong = await zoho('refund.succeeded', zdata, randomUUID(), randomBytes(16).toString('hex'));
  assert.ok(!zbad.accepted && !zwrong.accepted);
  assert.equal(o.status, 'PAID');
  assert.equal(z4.status, 'PAID');
  assert.equal(w.events.razorpay.size + w.events.zoho.size, 0, 'no event row for unsigned deliveries');
  assert.ok((await run(alice) as any).ok);
  pass('invalid signature is rejected with no state change (both gateways)');

  // 5. Zoho refund.succeeded (full) and payment.refunded; replay; other user unaffected.
  reset();
  const z = w.addPay('zoho_payment_sessions', alice, { paymentId: 'zp_5' });
  const zo = w.addPay('zoho_payment_sessions', bob, { paymentId: 'zp_5b' });
  assert.ok((await run(alice) as any).ok);
  const evId = randomUUID();
  const r5 = await zoho('refund.succeeded', { refund: { refund_id: 'zr', payment_id: 'zp_5', amount: z.amountPaise / 100 } }, evId);
  assert.ok(r5.accepted && !r5.duplicate);
  assert.equal(z.status, 'REFUNDED');
  assert.ok(z.refundedAt);
  assert.equal(await blocked(alice), true);
  assert.equal(z.used, 1);
  const stamp5 = z.refundedAt;
  const r5b = await zoho('refund.succeeded', { refund: { refund_id: 'zr', payment_id: 'zp_5', amount: z.amountPaise / 100 } }, evId);
  assert.equal(r5b.duplicate, true);
  assert.equal(z.refundedAt, stamp5);
  assert.equal(zo.status, 'PAID');
  assert.ok((await run(bob) as any).ok);
  // partial Zoho refund is ignored
  const z2 = w.addPay('zoho_payment_sessions', alice, { paymentId: 'zp_5c' });
  await zoho('refund.succeeded', { refund: { refund_id: 'zr2', payment_id: 'zp_5c', amount: 10 } });
  assert.equal(z2.status, 'PAID');
  // payment.refunded (by session id, status refunded)
  await zoho('payment.refunded', { payment: { payments_session_id: z2.gatewayId, payment_id: 'zp_5c', status: 'refunded' } });
  assert.equal(z2.status, 'REFUNDED');
  pass('zoho refund.succeeded/payment.refunded revoke, partial ignored, replay idempotent, other user unaffected');

  // 6. Out-of-order: a late paid event must never flip REFUNDED back to PAID.
  reset();
  o = w.addPay('razorpay_orders', alice);
  await rzp('refund.processed', { payment: { entity: rzpPay(o, { amount_refunded: o.amountPaise, status: 'refunded' }) }, refund: { entity: { status: 'processed', amount: o.amountPaise } } });
  assert.equal(o.status, 'REFUNDED');
  await rzp('payment.captured', { payment: { entity: rzpPay(o) } });
  assert.equal(o.status, 'REFUNDED', 'payment.captured after refund');
  await rzp('order.paid', { payment: { entity: rzpPay(o) }, order: { entity: { id: o.gatewayId, amount_paid: o.amountPaise, currency: 'INR' } } });
  assert.equal(o.status, 'REFUNDED', 'order.paid after refund');
  assert.ok(o.refundedAt);
  assert.equal(await blocked(alice), true);
  pass('razorpay: late payment.captured / order.paid never revive a REFUNDED order');

  reset();
  const zr = w.addPay('zoho_payment_sessions', alice, { paymentId: 'zp_6' });
  await zoho('refund.succeeded', { refund: { payment_id: 'zp_6', amount: zr.amountPaise / 100 } });
  assert.equal(zr.status, 'REFUNDED');
  await zoho('payment.succeeded', zSession(zr));
  assert.equal(zr.status, 'REFUNDED', 'payment.succeeded after refund');
  await zoho('payment.failed', zSession(zr));
  assert.equal(zr.status, 'REFUNDED', 'payment.failed after refund');
  assert.equal(await blocked(alice), true);
  // Plan session: no subscription/plan side effects for a refunded session.
  const zp = w.addPay('zoho_payment_sessions', alice, { kind: 'astrology_plan', planCode: 'plan_x', product: 'plan_x', status: 'REFUNDED', refundedAt: 5 });
  const before = w.subscriptionWrites;
  await zoho('payment.succeeded', zSession(zp));
  assert.equal(zp.status, 'REFUNDED');
  assert.equal(w.subscriptionWrites, before, 'no plan activation for a refunded session');
  // Control: the same event on a non-refunded plan session does activate (guard is not over-broad).
  const zc = w.addPay('zoho_payment_sessions', alice, { kind: 'astrology_plan', planCode: 'plan_x', product: 'plan_x', status: 'CREATED' });
  await zoho('payment.succeeded', zSession(zc));
  assert.equal(zc.status, 'PAID');
  assert.equal(w.subscriptionWrites, before + 1);
  pass('zoho: late payment.succeeded / payment.failed never revive a REFUNDED session, no plan side effects');

  // 7. Policy: a job that already holds a unit may finish after the refund; used is not decremented.
  reset();
  const owner = randomUUID();
  w.owners.add(owner);
  o = w.addPay('razorpay_orders', alice);
  const held = w.addJobHolding(o, { payload: { ownerUserId: owner } });
  await rzp('refund.processed', { payment: { entity: rzpPay(o, { amount_refunded: o.amountPaise, status: 'refunded' }) }, refund: { entity: { status: 'processed', amount: o.amountPaise } } });
  assert.equal(o.status, 'REFUNDED');
  const key = astrologyKey(held.id, held.attempt);
  const done = await finalizeWorkerCallback(w.transaction as never, {
    jobId: held.id, status: 'COMPLETED', outputFileId: null, errorMessage: null, claimToken: held.claim_token, attempt: held.attempt,
    result: { file_name: key.split('/').pop(), file_size: 10, storage_key: key, sha256: randomSha256() },
  } as never);
  assert.equal(done.status, 'COMPLETED');
  assert.equal(o.used, 1);
  assert.equal(w.media.length, 1, 'the generated PDF stays registered for its owner');
  pass('in-flight job holding a unit finishes after a refund; its PDF stays');
}

main().catch((e) => { console.error(e); process.exit(1); });
