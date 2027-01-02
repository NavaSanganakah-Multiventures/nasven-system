/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * P0b concurrency on a REAL PostgreSQL through the public path createReportJob()
 * (real payment, membership and system_jobs tables, real row locks, real transactions).
 * 10 parallel exports on ONE paid order (2 units) create exactly 2 jobs, used = 2 and
 * the other 8 get 402 PAYMENT_REQUIRED. The job quota is raised so it cannot mask the
 * result. Same for a Zoho session, and two orders give exactly 4.
 *   - DATABASE_URL unset locally: prints SKIP and exits 0.
 *   - DATABASE_URL unset with CI=true: FAILS, so CI can never pass silently.
 * Needs the migrated database (CI step "Apply migrations").
 *
 * Run: DATABASE_URL=... npx tsx backend/tests/test-report-units-pg.ts
 */
import assert from 'node:assert/strict';
import { pgGate, pgWorld, type PgWorld, type Table } from './report-units-pg-helper';

const pass = (m: string) => console.log(`[PASS] ${m}`);

async function burst(w: PgWorld, org: string, user: string, n = 10) {
  const results = await Promise.all(Array.from({ length: n }, () => w.create(org, user)));
  const ok = results.filter((r) => r.ok);
  const denied = results.filter((r) => !r.ok) as Array<{ ok: false; status: number; code: string }>;
  return { ok, denied };
}

async function main() {
  if (!pgGate('test-report-units-pg')) return;
  const w = await pgWorld();
  for (const table of ['razorpay_orders', 'zoho_payment_sessions'] as Table[]) {
    // One paid order/session, 10 parallel exports: exactly 2 jobs.
    const { org, users: [user, other] } = await w.newOrgWithUsers(2);
    const pay = await w.addPayment(table, org, user);
    const { ok, denied } = await burst(w, org, user);
    assert.equal(ok.length, 2, `${table}: exactly 2 exports succeed, got ${ok.length}`);
    assert.equal(denied.length, 8);
    assert.ok(denied.every((d) => d.status === 402 && d.code === 'PAYMENT_REQUIRED'), `${table}: the rest is 402 PAYMENT_REQUIRED`);
    const jobs = await w.jobsOf(org, user);
    assert.equal(jobs.length, 2, `${table}: exactly 2 system_jobs rows`);
    assert.ok(jobs.every((j) => j.entitlement_order_id === pay.id && j.entitlement_source === (table === 'razorpay_orders' ? 'razorpay' : 'zoho')));
    assert.equal((await w.row(table, pay.id)).used, 2, `${table}: entitlement_units_used = 2`);
    // Nothing is left and a later call stays refused; another user of the org never shares the payment.
    assert.equal((await w.create(org, user)).ok, false);
    assert.equal((await w.create(org, other)).ok, false, "another user cannot use the payer's units");
    assert.equal((await w.row(table, pay.id)).used, 2);
    pass(`${table}: 10 parallel exports on one payment => exactly 2 jobs, used = 2, 8 x 402`);
  }

  // Two paid orders (one per gateway): exactly 4 of 10.
  const { org, users: [user] } = await w.newOrgWithUsers(1);
  const a = await w.addPayment('razorpay_orders', org, user);
  const b = await w.addPayment('zoho_payment_sessions', org, user);
  const two = await burst(w, org, user);
  assert.equal(two.ok.length, 4, `two payments give exactly 4, got ${two.ok.length}`);
  assert.equal((await w.jobsOf(org, user)).length, 4);
  assert.equal((await w.row('razorpay_orders', a.id)).used + (await w.row('zoho_payment_sessions', b.id)).used, 4);
  assert.equal((await w.row('razorpay_orders', a.id)).used, 2);
  assert.equal((await w.row('zoho_payment_sessions', b.id)).used, 2);
  pass('two payments, 10 parallel exports => exactly 4 jobs, each payment used = 2');

  // A refunded payment gives nothing.
  const r = await w.newOrgWithUsers(1);
  const refunded = await w.addPayment('razorpay_orders', r.org, r.users[0], 'REFUNDED');
  const none = await burst(w, r.org, r.users[0], 4);
  assert.equal(none.ok.length, 0);
  assert.equal((await w.row('razorpay_orders', refunded.id)).used, 0);
  pass('refunded payment: no job, no unit used');
}

main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
