/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * P0b review fixes, each with a test that fails when the fix is reverted:
 *  1. The stale sweep uses one short transaction per job and never holds two payment rows.
 *  2. A failing sweep step rolls back only its own job; the others stay swept.
 *  3. A refund that carries only an unknown payment id fails the webhook (error row, gateway
 *     retries) and succeeds once the payment is recorded; a refund for an order id we do not
 *     hold is ignored; an unverifiable partial refund is logged.
 *  4. The exhausted 402 carries an additive reason and a bilingual message; code stays PAYMENT_REQUIRED.
 * The real handlers and createReportJob run against report-units-model.ts.
 *
 * Run: NODE_ENV=test npx tsx backend/tests/test-report-units-review-fixes.ts
 * Real-PostgreSQL twin for lock order: test-report-units-pg-sweep.ts (CI only).
 */
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { World } from './report-units-model';

const pass = (m: string) => console.log(`[PASS] ${m}`);

async function main() {
  process.env.RAZORPAY_WEBHOOK_SECRET = randomBytes(24).toString('hex');
  process.env.ZOHO_PAYMENTS_WEBHOOK_SECRET = randomBytes(24).toString('hex');
  const { db } = await import('../services/core-api/src/core/db/pool.ts');
  const { hmacSha256Hex } = await import('../services/core-api/src/modules/payments/payment-crypto.ts');
  const { handleRazorpayWebhook } = await import('../services/core-api/src/modules/payments/razorpay.webhook.ts');
  const { handleZohoWebhook } = await import('../services/core-api/src/modules/payments/zoho.webhook.ts');
  const { createReportJob, jobRefusalBody } = await import('../services/core-api/src/modules/jobs/jobs.create.ts');
  const { failStalePendingJobs } = await import('../services/core-api/src/modules/jobs/jobs.reconcile.ts');

  let w = new World();
  (db as any).query = (s: string, p?: unknown[]) => w.query(s, p);
  const warnings: string[] = [];
  const realWarn = console.warn;
  console.warn = (...a: unknown[]) => { warnings.push(a.join(' ')); };

  try {
    // 1 + 2. Sweep transactions.
    w = new World();
    const user = randomUUID();
    const p1 = w.addPay('razorpay_orders', user);
    const p2 = w.addPay('zoho_payment_sessions', user);
    const jobs = [w.addJobHolding(p1, { stale: true }), w.addJobHolding(p2, { stale: true }), w.addJobHolding(p1, { stale: true })];
    const txLog: string[][] = [];
    const sweepTx = (poison?: string) => async <T>(work: (q: any) => Promise<T>): Promise<T> => {
      const payTouched = new Set<string>();
      const snap = { pays: w.pays.map((x) => ({ ...x })), jobs: [...w.jobs.values()].map((j) => ({ ...j })) };
      try {
        return await w.transaction(async (q) => work(async (sql: string, p?: unknown[]) => {
          if (/^UPDATE (razorpay_orders|zoho_payment_sessions)/.test(sql.trim())) payTouched.add(String(p?.[0]));
          if (poison && sql.includes('SET entitlement_returned_at') && p?.[0] === poison) throw new Error('simulated deadlock abort');
          return q(sql, p);
        }));
      } catch (e) {
        snap.pays.forEach((x, i) => Object.assign(w.pays[i], x));
        snap.jobs.forEach((j) => Object.assign(w.jobs.get(j.id)!, j));
        throw e;
      } finally {
        txLog.push([...payTouched]);
      }
    };
    const direct = (s: string, p?: unknown[]) => w.query(s, p);

    const done = await failStalePendingJobs(direct, 30, sweepTx(jobs[0].id));
    assert.equal(txLog.length, 3, 'one transaction per job, not one for the whole sweep');
    assert.ok(txLog.every((t) => t.length <= 1), 'no transaction touches two payment rows');
    assert.deepEqual(done.sort(), [jobs[1].id, jobs[2].id].sort(), 'the failing job is skipped, the others are swept');
    assert.equal(w.jobs.get(jobs[0].id)!.status, 'PENDING', 'the failing job rolled back and stays PENDING');
    assert.equal(p1.used, 1, 'the failing job still holds its unit; the other p1 job returned one');
    assert.equal(p2.used, 0);
    assert.ok(warnings.some((m) => m.includes('reconcile could not fail job')), 'the failed step is logged');
    const again = await failStalePendingJobs(direct, 30, sweepTx());
    assert.deepEqual(again, [jobs[0].id], 'the next sweep finishes it');
    assert.equal(p1.used, 0);
    pass('sweep: one short transaction per job, a failing step does not undo the others, next sweep finishes it');

    // 2b. Jobs that keep failing sit first in created_at order; they must not starve newer stale jobs.
    w = new World();
    const sUser = randomUUID();
    const sp = w.addPay('razorpay_orders', sUser);
    const bad: string[] = [1, 2, 3].map(() => w.addJobHolding(sp, { stale: true }).id);
    const fresh = [1, 2].map(() => w.addJobHolding(sp, { stale: true }).id);
    const poisonTx = async <T>(work: (q: any) => Promise<T>): Promise<T> => {
      const snap = [...w.jobs.values()].map((j) => ({ ...j }));
      try {
        return await w.transaction(async (q) => work(async (sql: string, p?: unknown[]) => {
          if (sql.includes('SET entitlement_returned_at') && bad.includes(String(p?.[0]))) throw new Error('persistent failure');
          return q(sql, p);
        }));
      } catch (e) {
        snap.forEach((j) => Object.assign(w.jobs.get(j.id)!, j));
        throw e;
      }
    };
    const swept = await failStalePendingJobs((sql, p) => w.query(sql, p), 30, poisonTx, 2);
    assert.deepEqual(swept.sort(), [...fresh].sort(), 'newer stale jobs are swept even though 3 older ones keep failing (batch size 2)');
    assert.ok(bad.every((id) => w.jobs.get(id)!.status === 'PENDING'), 'failing jobs rolled back');
    assert.ok(fresh.every((id) => w.jobs.get(id)!.status === 'FAILED'));
    pass('sweep: persistently failing jobs do not starve newer stale jobs');

    // 3. Refund webhooks.
    const rzpSecret = process.env.RAZORPAY_WEBHOOK_SECRET!;
    const zohoSecret = process.env.ZOHO_PAYMENTS_WEBHOOK_SECRET!;
    const rzpRaw = JSON.stringify({ event: 'refund.processed', payload: { refund: { entity: { id: 'rfnd_1', payment_id: 'pay_late', amount: 49900, status: 'processed' } } } });
    const rzpSig = await hmacSha256Hex(rzpSecret, rzpRaw);
    w = new World();
    const o = w.addPay('razorpay_orders', user);
    let out = await handleRazorpayWebhook(rzpRaw, rzpSig, undefined, 'platform');
    assert.equal(out.accepted, false, 'payment id not recorded yet: the webhook fails so the gateway retries');
    assert.equal(o.status, 'PAID');
    assert.ok([...w.events.razorpay.values()].some((e) => e.error), 'error row written, event not marked processed');
    assert.ok([...w.events.razorpay.values()].every((e) => !e.processed));
    w.rzpPayments.set('pay_late', { orderId: o.id, gatewayOrderId: o.gatewayId });
    out = await handleRazorpayWebhook(rzpRaw, rzpSig, undefined, 'platform');
    assert.equal(out.accepted && !out.duplicate, true, out.reason);
    assert.equal(o.status, 'REFUNDED', 'the retry revokes');
    pass('razorpay: a refund that arrives before its payment is recorded is retried, not lost');

    const zRaw = JSON.stringify({ event_id: randomUUID(), event_type: 'refund.succeeded', event_data: { refund: { payment_id: 'zp_late', amount: 499 } } });
    const zSign = async () => { const ts = String(Math.floor(Date.now() / 1000)); return `t=${ts},v=${await hmacSha256Hex(zohoSecret, `${ts}.${zRaw}`)}`; };
    const s = w.addPay('zoho_payment_sessions', user);
    await assert.rejects(async () => handleZohoWebhook(zRaw, await zSign(), undefined), /retry later/, 'zoho: unknown payment id only => the webhook throws (5xx, gateway retries)');
    assert.ok([...w.events.zoho.values()].some((e) => e.error && !e.processed), 'error row written, event not processed');
    assert.equal(s.status, 'PAID');
    s.paymentId = 'zp_late';
    out = await handleZohoWebhook(zRaw, await zSign(), undefined);
    assert.equal(out.accepted && !out.duplicate, true, out.reason);
    assert.equal(s.status, 'REFUNDED');
    pass('zoho: a refund that arrives before its payment is recorded is retried, not lost');

    // An order id we do not hold is another product's refund: accepted and ignored, no endless retry.
    const foreignRaw = JSON.stringify({ event: 'payment.refunded', payload: { payment: { entity: { id: 'pay_x', order_id: 'order_not_ours', amount: 100, amount_refunded: 100, status: 'refunded' } } } });
    const before = w.pays.map((x) => x.status).join();
    out = await handleRazorpayWebhook(foreignRaw, await hmacSha256Hex(rzpSecret, foreignRaw), undefined, 'platform');
    assert.equal(out.accepted, true);
    assert.equal(w.pays.map((x) => x.status).join(), before);
    pass('refund for an order id we do not hold is ignored (no retry storm)');

    // Partial refund without the cumulative figure is logged for review; with it, no warning.
    const partial = async (pay: Record<string, unknown>) => {
      const raw = JSON.stringify({ event: 'refund.processed', payload: { payment: { entity: { id: 'pay_p', order_id: o2.gatewayId, ...pay } }, refund: { entity: { id: randomUUID(), amount: 1000, status: 'processed' } } } });
      return handleRazorpayWebhook(raw, await hmacSha256Hex(rzpSecret, raw), undefined, 'platform');
    };
    const o2 = w.addPay('razorpay_orders', user);
    warnings.length = 0;
    await partial({});
    assert.ok(warnings.some((m) => m.includes('refund_partial_unverifiable')), 'unverifiable partial is logged');
    warnings.length = 0;
    await partial({ amount_refunded: 1000 });
    assert.ok(!warnings.some((m) => m.includes('refund_partial_unverifiable')));
    assert.equal(o2.status, 'PAID', 'a partial refund never revokes');
    pass('partial refund without a cumulative amount is logged; with it, quiet');

    // 4. Exhausted 402.
    w = new World();
    const buyer = randomUUID();
    const org = randomUUID();
    w.addPay('razorpay_orders', buyer);
    const run = (u: string) => createReportJob({ jobType: 'ASTROLOGY_DEEP_REPORT', payload: {}, userId: u, claimedOrgId: org, superAdmin: false },
      { transaction: (work: any) => w.transaction(work), dispatch: async () => true } as never) as Promise<any>;
    assert.ok((await run(buyer)).ok && (await run(buyer)).ok);
    const ex = await run(buyer);
    assert.equal(ex.status, 402);
    assert.equal(ex.code, 'PAYMENT_REQUIRED');
    assert.equal(ex.reason, 'REPORT_UNITS_EXHAUSTED');
    assert.match(ex.message, /[\u0900-\u097F]/);
    assert.match(ex.message, /Both reports/);
    assert.deepEqual(Object.keys(jobRefusalBody(ex).error).sort(), ['code', 'message', 'reason']);
    const never = await run(randomUUID());
    assert.equal(never.status, 402);
    assert.equal(never.reason, undefined, 'never paid has no reason');
    assert.deepEqual(Object.keys(jobRefusalBody(never).error).sort(), ['code', 'message']);
    pass('exhausted 402: PAYMENT_REQUIRED + additive reason, bilingual message; never paid unchanged');
  } finally {
    console.warn = realWarn;
  }
}

main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
