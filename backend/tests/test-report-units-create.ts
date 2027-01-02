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

type Pay = {
  id: string; table: 'razorpay_orders' | 'zoho_payment_sessions'; user: string; status: string;
  refunded: boolean; used: number; total: number; at: number; product: string;
};

async function main() {
  const { db } = await import('../services/core-api/src/core/db/pool.ts');
  const { createReportJob } = await import('../services/core-api/src/modules/jobs/jobs.create.ts');
  const { reportUnitsFromNotes } = await import('../services/core-api/src/modules/payments/entitlement.units.ts');

  const ids = () => randomUUID();
  const org = ids();
  const [alice, bob, sup] = [ids(), ids(), ids()];
  let pays: Pay[] = [];
  let jobs: any[] = [];
  let clock = 1;
  const add = (table: Pay['table'], user: string, over: Partial<Pay> = {}) => {
    const p: Pay = { id: ids(), table, user, status: 'PAID', refunded: false, used: 0, total: 2, at: clock++, product: 'astro_deep_report', ...over };
    pays.push(p);
    return p;
  };
  const eligible = (p: Pay, table: string, user: string, product: string) =>
    p.table === table && p.user === user && p.product === product && p.status === 'PAID' && !p.refunded;
  const oldest = (table: string, user: string, product: string) =>
    pays.filter((p) => eligible(p, table, user, product) && p.used < p.total).sort((a, b) => a.at - b.at)[0];

  (db as any).query = async (sql: string, p: any[] = []) => {
    const q = sql.replace(/\s+/g, ' ');
    if (q.includes('is_superadmin FROM users')) return { rows: [{ is_superadmin: p[0] === sup }] };
    if (q.includes('FROM organization_members')) return { rows: [{ id: 'm' }] };
    if (q.includes('FROM payment_products')) return { rows: [{ x: 1 }] };
    if (q.includes('UNION ALL') && q.includes('FROM razorpay_orders')) {
      const any = pays.some((x) => x.user === p[0] && x.product === p[1] && x.status === 'PAID' && !x.refunded);
      return { rows: any ? [{ id: 'o' }] : [] };
    }
    const sel = q.match(/^SELECT created_at FROM (razorpay_orders|zoho_payment_sessions) /);
    if (sel) {
      const r = oldest(sel[1], p[0], p[1]);
      return { rows: r ? [{ created_at: new Date(r.at) }] : [] };
    }
    const upd = q.match(/^UPDATE (razorpay_orders|zoho_payment_sessions) SET entitlement_units_used = entitlement_units_used \+ 1/);
    if (upd) {
      assert.ok(q.includes('FOR UPDATE SKIP LOCKED'), 'claim must lock with SKIP LOCKED');
      const r = oldest(upd[1], p[0], p[1]);
      if (!r) return { rows: [] };
      r.used += 1;
      return { rows: [{ id: r.id }] };
    }
    if (q.includes('pg_advisory_xact_lock')) return { rows: [] };
    if (q.includes('FROM system_jobs')) return { rows: [{ user_active: '0', org_active: '0', user_hour: '0', org_hour: '0' }] };
    if (q.includes('INSERT INTO system_jobs')) {
      const job = { id: ids(), org: p[0], type: p[1], source: p[3], orderId: p[4] };
      jobs.push(job);
      return { rows: [job] };
    }
    return { rows: [] };
  };
  const deps = { transaction: (work: any) => work((s: string, pr?: unknown[]) => db.query(s, pr)), dispatch: async () => true };
  const run = (user: string, superAdmin = false, jobType = 'ASTROLOGY_DEEP_REPORT') =>
    createReportJob({ jobType, payload: {}, userId: user, claimedOrgId: org, superAdmin }, deps as any);
  const reset = () => { pays = []; jobs = []; clock = 1; };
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
    assert.equal(jobs.length, 2);
    assert.equal(pay.used, 2);
    const src = table === 'razorpay_orders' ? 'razorpay' : 'zoho';
    assert.ok(jobs.every((j) => j.source === src && j.orderId === pay.id), 'job records source and order id');
    pass(`${table}: 1st and 2nd PDF ok, 3rd is 402 with a plain message`);
  }

  // 2. Two orders => 4 jobs, oldest first, then 402. Mixed gateways.
  reset();
  const o1 = add('razorpay_orders', alice);
  const o2 = add('zoho_payment_sessions', alice);
  for (let i = 0; i < 4; i++) assert.ok((await run(alice)).ok, `job ${i + 1}`);
  assert.deepEqual(jobs.map((j) => j.orderId), [o1.id, o1.id, o2.id, o2.id], 'oldest payment is used first');
  expect402(await run(alice));
  pass('two payments give 4 jobs, oldest first, then 402');

  // 3. Refunded payment gives nothing (status REFUNDED or refunded_at set).
  reset();
  add('razorpay_orders', alice, { status: 'REFUNDED' });
  add('zoho_payment_sessions', alice, { refunded: true });
  expect402(await run(alice), false);
  assert.equal(jobs.length, 0);
  pass('refunded payments give no unit');

  // 4. Other user's payment never counts; units stay untouched.
  reset();
  const bobs = add('razorpay_orders', bob);
  expect402(await run(alice), false);
  assert.equal(bobs.used, 0);
  assert.equal(jobs.length, 0);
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
  assert.equal(jobs.length, 5);
  assert.ok(jobs.every((j) => j.source === null && j.orderId === null));
  pass('superadmin consumes nothing');

  // 7. Parallel requests on one order never exceed 2 jobs.
  reset();
  const par = add('razorpay_orders', alice);
  const rs = await Promise.all(Array.from({ length: 8 }, () => run(alice)));
  assert.equal(rs.filter((r) => r.ok).length, 2);
  assert.equal(rs.filter((r: any) => !r.ok && r.status === 402).length, 6);
  assert.equal(par.used, 2);
  assert.equal(jobs.length, 2);
  pass('8 parallel requests on one payment create exactly 2 jobs');

  // 8. Config: units per payment from product notes, default 2.
  assert.equal(reportUnitsFromNotes({}), 2);
  assert.equal(reportUnitsFromNotes(null), 2);
  assert.equal(reportUnitsFromNotes({ report_units: '3' }), 3);
  assert.equal(reportUnitsFromNotes({ report_units: 5 }), 5);
  for (const bad of ['0', -1, 1.5, 'abc', 999, '']) assert.equal(reportUnitsFromNotes({ report_units: bad }), 2);
  pass('report_units from product notes, default 2');
}

main().catch((e) => { console.error(e); process.exit(1); });
