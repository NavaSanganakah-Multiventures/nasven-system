/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * P0b lock order on a REAL PostgreSQL: the stale-job sweep (one short transaction per
 * job) racing createReportJob's multi-row payment lock. Each user has a Razorpay and a
 * Zoho payment with a stale job on each; sweeps and new exports run at the same time.
 * Expected: no deadlock or aborted sweep step (no "reconcile could not fail job"
 * warning), every stale job FAILED with its unit returned once, and both new exports
 * succeed. Also: a step that fails leaves the other jobs swept.
 *   - DATABASE_URL unset locally: prints SKIP and exits 0. With CI=true: FAILS.
 *
 * Run: DATABASE_URL=... npx tsx backend/tests/test-report-units-pg-sweep.ts
 */
import assert from 'node:assert/strict';
import { pgGate, pgWorld, type Table } from './report-units-pg-helper';

const pass = (m: string) => console.log(`[PASS] ${m}`);
const USERS = 12;

async function main() {
  if (!pgGate('test-report-units-pg-sweep')) return;
  const w = await pgWorld();
  const { failStalePendingJobs } = await import('../services/core-api/src/modules/jobs/jobs.reconcile.ts');
  const tx = (work: any) => w.db.transaction(work);
  const run = (q = (sql: string, p?: unknown[]) => w.db.query(sql, p), transaction: any = tx) => failStalePendingJobs(q as never, 30, transaction);

  const warnings: string[] = [];
  const realWarn = console.warn;
  console.warn = (...a: unknown[]) => { warnings.push(a.join(' ')); };

  /** A user with one paid order per gateway, one stale PENDING job holding a unit on each. */
  async function staleUser() {
    const { org, users: [user] } = await w.newOrgWithUsers(1);
    const pays = [await w.addPayment('razorpay_orders', org, user), await w.addPayment('zoho_payment_sessions', org, user)];
    const jobs: string[] = [];
    for (const pay of pays) {
      await w.q(`UPDATE ${pay.table} SET entitlement_units_used = 1 WHERE id = $1`, [pay.id]);
      const src = pay.table === 'razorpay_orders' ? 'razorpay' : 'zoho';
      const id = (await w.q(
        `INSERT INTO system_jobs (org_id, job_type, payload, status, entitlement_source, entitlement_order_id, created_at, updated_at)
         VALUES ($1, 'ASTROLOGY_DEEP_REPORT', $2::jsonb, 'PENDING', $3, $4, CURRENT_TIMESTAMP - INTERVAL '3 hours', CURRENT_TIMESTAMP - INTERVAL '3 hours') RETURNING id`,
        [org, JSON.stringify({ ownerUserId: user }), src, pay.id]
      )).rows[0].id as string;
      jobs.push(id);
    }
    return { org, user, pays, jobs };
  }

  try {
    // 1. Sweeps racing new exports on the same multi-payment users: no deadlock, no lost return.
    const users = await Promise.all(Array.from({ length: USERS }, staleUser));
    const work = [
      run(), run(), run(),
      ...users.flatMap((u) => [w.create(u.org, u.user), w.create(u.org, u.user)]),
    ];
    const results = await Promise.all(work.map((p) => p.catch((e: any) => ({ threw: e?.code ?? String(e) }))));
    assert.ok(results.every((r: any) => !r?.threw), `nothing threw (deadlock 40P01?): ${JSON.stringify(results.find((r: any) => r?.threw))}`);
    await run(); // anything a racing sweep step skipped is swept now
    assert.deepEqual(warnings.filter((m) => m.includes('reconcile could not fail job')), [], 'no sweep step aborted');
    for (const u of users) {
      const created = await w.jobsOf(u.org, u.user);
      const staleJobs = created.filter((j: any) => u.jobs.includes(j.id));
      assert.ok(staleJobs.every((j: any) => j.status === 'FAILED' && j.entitlement_returned_at), 'stale jobs FAILED, unit marker set');
      const fresh = created.filter((j: any) => !u.jobs.includes(j.id));
      assert.equal(fresh.length, 2, 'both new exports created');
      const used = (await Promise.all(u.pays.map((p: any) => w.row(p.table as Table, p.id)))).reduce((n: number, r: any) => n + Number(r.used), 0);
      assert.equal(used, 2, 'returns (-2) and the two new exports (+2) add up exactly');
    }
    pass(`${USERS} users: sweeps racing exports, no deadlock, every unit returned once`);

    // 2. One failing step does not roll back the other jobs of the sweep.
    const [a, b] = await Promise.all([staleUser(), staleUser()]);
    const poison = a.jobs[0];
    const failingTx = (work: any) => tx((q: any) => work(async (sql: string, p?: unknown[]) => {
      if (sql.includes('SET entitlement_returned_at') && p?.[0] === poison) throw new Error('simulated aborted transaction');
      return q(sql, p);
    }));
    await run(undefined, failingTx);
    const status = async (id: string) => (await w.q('SELECT status FROM system_jobs WHERE id = $1', [id])).rows[0].status;
    assert.equal(await status(poison), 'PENDING', 'the failing job was rolled back and stays PENDING');
    assert.equal(await status(a.jobs[1]), 'FAILED', 'the other job of the same user is swept');
    assert.ok([await status(b.jobs[0]), await status(b.jobs[1])].every((s) => s === 'FAILED'), "another user's jobs are swept");
    assert.equal(Number((await w.row(a.pays[0].table as Table, a.pays[0].id)).used), 1, 'the unit of the rolled-back job is still held');
    await run();
    assert.equal(await status(poison), 'FAILED', 'the next sweep picks it up');
    assert.equal(Number((await w.row(a.pays[0].table as Table, a.pays[0].id)).used), 0, 'and returns its unit');
    pass('a failing step leaves the rest of the sweep committed; next sweep finishes it');
  } finally {
    console.warn = realWarn;
  }
}

main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
