/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * P0b: one PAID payment gives exactly 2 Deep Report jobs. createReportJob() is the
 * REAL code; only the database is an in-memory model that runs the payment-unit
 * SQL (oldest eligible PAID, not refunded, own user, used < total, used + 1).
 * The tests fail when consumeReportUnit() is removed from createReportJob().
 *
 * Run: NODE_ENV=test npx tsx backend/tests/test-report-units-create.ts
 * The PostgreSQL twin (real locks, two pools) is test-report-units-pg.ts (CI only).
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { World, type PayTable } from './report-units-model';

async function main() {
  const { db } = await import('../services/core-api/src/core/db/pool.ts');
  const { createReportJob } = await import('../services/core-api/src/modules/jobs/jobs.create.ts');
  const { reportUnitsFromNotes } = await import('../services/core-api/src/modules/payments/entitlement.units.ts');

  const ids = () => randomUUID();
  const org = ids();
  const [alice, bob, sup] = [ids(), ids(), ids()];
  let w = new World();
  w.superadmin.add(sup);
  (db as any).query = (s: string, p?: unknown[]) => w.query(s, p);
  const add = (table: PayTable, user: string, over: Record<string, unknown> = {}) => w.addPay(table, user, over as never);
  const jobList = () => [...w.jobs.values()].map((j) => ({ source: j.entitlement_source, orderId: j.entitlement_order_id }));
  const deps = { transaction: (work: any) => w.transaction(work), dispatch: async () => true };
  const run = (user: string, superAdmin = false, jobType = 'ASTROLOGY_DEEP_REPORT') =>
    createReportJob({ jobType, payload: {}, userId: user, claimedOrgId: org, superAdmin }, deps as any);
  const reset = () => { w = new World(); w.superadmin.add(sup); };
  const pass = (m: string) => console.log(`[PASS] ${m}`);
  // `exhausted` = paid but no unit left (this message); otherwise the pre-gate's "not purchased" 402.
  const expect402 = (r: any, exhausted = true) => {
    assert.equal(r.ok, false);
    assert.equal(r.status, 402);
    assert.equal(r.code, 'PAYMENT_REQUIRED');
    if (!exhausted) return;
    assert.ok(r.message.includes('दोनों रिपोर्टें बन चुकी हैं'), r.message);
    assert.ok(!/razorpay|zoho|select|order_id|entitlement/i.test(r.message), 'no internals in the message');
  };

  // 1. One payment => exactly 2 jobs, 3rd is 402. Both gateways.
  for (const table of ['razorpay_orders', 'zoho_payment_sessions'] as const) {
    reset();
    const pay = add(table, alice);
    const a = (await run(alice)) as any;
    const b = (await run(alice)) as any;
    assert.ok(a.ok && b.ok, `${table}: first two succeed`);
    expect402(await run(alice));
    assert.equal(w.jobs.size, 2);
    assert.equal(pay.used, 2);
    const src = table === 'razorpay_orders' ? 'razorpay' : 'zoho';
    assert.ok(jobList().every((j) => j.source === src && j.orderId === pay.id), 'job records source and order id');
    pass(`${table}: 1st and 2nd PDF ok, 3rd is 402 with a plain message`);
  }

  // 2. Two orders => 4 jobs, oldest first, then 402. Mixed gateways.
  reset();
  const o1 = add('razorpay_orders', alice);
  const o2 = add('zoho_payment_sessions', alice);
  for (let i = 0; i < 4; i++) assert.ok((await run(alice)).ok, `job ${i + 1}`);
  assert.deepEqual(jobList().map((j) => j.orderId), [o1.id, o1.id, o2.id, o2.id], 'oldest payment is used first');
  expect402(await run(alice));
  pass('two payments give 4 jobs, oldest first, then 402');

  // 3. Refunded payment gives nothing (status REFUNDED or refunded_at set).
  reset();
  add('razorpay_orders', alice, { status: 'REFUNDED' });
  add('zoho_payment_sessions', alice, { refundedAt: 1 });
  expect402(await run(alice), false);
  assert.equal(w.jobs.size, 0);
  pass('refunded payments give no unit');

  // 4. Other user's payment never counts; units stay untouched.
  reset();
  const bobs = add('razorpay_orders', bob);
  expect402(await run(alice), false);
  assert.equal(bobs.used, 0);
  assert.equal(w.jobs.size, 0);
  assert.ok((await run(bob)).ok);
  assert.equal(bobs.used, 1);
  pass("another user's payment never counts");

  // 5. A different product never counts.
  reset();
  add('razorpay_orders', alice, { product: 'some_other_product' });
  expect402(await run(alice), false);
  pass('other product gives no unit');

  // 6. DB-verified superadmin: no unit consumed, NULL entitlement columns, never blocked.
  reset();
  const sp = add('razorpay_orders', sup);
  for (let i = 0; i < 5; i++) assert.ok((await run(sup, true)).ok);
  assert.equal(sp.used, 0);
  assert.equal(w.jobs.size, 5);
  assert.ok(jobList().every((j) => j.source === null && j.orderId === null));
  pass('superadmin consumes nothing');

  // 7. Parallel requests on one order serialise on the row lock: exactly 2 jobs, the other 6 get the true 402.
  // (With SKIP LOCKED a loser could get a false 402 while a unit remained; the model throws on SKIP LOCKED.)
  for (const table of ['razorpay_orders', 'zoho_payment_sessions'] as const) {
    reset();
    const par = add(table, alice);
    const rs = await Promise.all(Array.from({ length: 8 }, () => run(alice)));
    assert.equal(rs.filter((r) => r.ok).length, 2);
    assert.equal(rs.filter((r: any) => !r.ok && r.status === 402).length, 6);
    for (const r of rs.filter((x: any) => !x.ok)) expect402(r);
    assert.equal(par.used, 2);
    assert.equal(w.jobs.size, 2);
  }
  // Two payments, 6 parallel requests: 4 jobs (2 + 2), never a false 402 while a unit remains.
  reset();
  const [pa, pb] = [add('razorpay_orders', alice), add('zoho_payment_sessions', alice)];
  const rs2 = await Promise.all(Array.from({ length: 6 }, () => run(alice)));
  assert.equal(rs2.filter((r) => r.ok).length, 4);
  assert.equal(pa.used + pb.used, 4);
  pass('8 parallel requests on one payment create exactly 2 jobs; 2 payments give exactly 4');

  // 8. Config: units per payment from product notes, default 2.
  assert.equal(reportUnitsFromNotes({}), 2);
  assert.equal(reportUnitsFromNotes(null), 2);
  assert.equal(reportUnitsFromNotes({ report_units: '3' }), 3);
  assert.equal(reportUnitsFromNotes({ report_units: 5 }), 5);
  for (const bad of ['0', -1, 1.5, 'abc', 999, '']) assert.equal(reportUnitsFromNotes({ report_units: bad }), 2);
  pass('report_units from product notes, default 2');

  // 9. Every eligibility predicate of the unit claim is needed. Alice has a used-up PAID order, so the
  // pre-gate passes and the claim SELECT itself must reject each row below; it must not even lock them.
  reset();
  const usedUp = add('razorpay_orders', alice, { used: 2 });              // entitlement_units_used < entitlement_units_total
  const noClaim = [
    usedUp,
    add('razorpay_orders', bob),                                             // user_id = $1
    add('razorpay_orders', alice, { product: 'some_other_product' }),       // product_ref = $2
    add('razorpay_orders', alice, { status: 'REFUNDED' }),                  // status = 'PAID' (refunded_at not set yet)
    add('zoho_payment_sessions', alice, { status: 'CREATED' }),             // status = 'PAID'
    add('zoho_payment_sessions', alice, { kind: 'astrology_plan' }),        // product_kind = 'astrology_report'
    add('zoho_payment_sessions', alice, { refundedAt: 1 }),                 // refunded_at IS NULL
  ];
  const before = noClaim.map((x) => x.used);
  const denied = (await run(alice)) as any;
  assert.equal(denied.ok, false, 'no eligible payment: refused');
  assert.equal(denied.status, 402);
  assert.equal(w.jobs.size, 0, 'no job created from an ineligible payment');
  assert.deepEqual(noClaim.map((x) => x.used), before, 'no unit taken from an ineligible payment');
  assert.deepEqual(w.claimLocks.flat(), [], 'the claim locks no ineligible payment row');
  const good = add('zoho_payment_sessions', alice);
  w.claimLocks = [];
  assert.ok((await run(alice)).ok, 'an eligible payment next to them still works');
  assert.deepEqual(w.claimLocks.flat(), [good.id], 'only the eligible payment is locked');
  assert.deepEqual(jobList(), [{ source: 'zoho', orderId: good.id }]);
  assert.deepEqual(noClaim.map((x) => x.used), before);
  pass('claim: user, product, PAID, product kind, not refunded and units left are each enforced');
}

main().catch((e) => { console.error(e); process.exit(1); });
