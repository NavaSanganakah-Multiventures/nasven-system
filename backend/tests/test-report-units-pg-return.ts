/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * P0b unit return on a REAL PostgreSQL. A FAILED job gives its unit back exactly once
 * under parallel calls of each real path: worker callback (finalizeWorkerCallback),
 * dispatch failure (dispatchJobToWorker) and the reconcile sweep (failStalePendingJobs),
 * and when all three race on the same job. used is decremented exactly once, the marker
 * is set once, and the freed unit can be used again (but never more than 2 at a time).
 *   - DATABASE_URL unset locally: prints SKIP and exits 0. With CI=true: FAILS.
 * Needs the migrated database (CI step "Apply migrations").
 *
 * Run: DATABASE_URL=... npx tsx backend/tests/test-report-units-pg-return.ts
 */
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { pgGate, pgWorld } from './report-units-pg-helper';

const pass = (m: string) => console.log(`[PASS] ${m}`);
const N = 8;

async function main() {
  if (!pgGate('test-report-units-pg-return')) return;
  const w = await pgWorld();
  const { finalizeWorkerCallback } = await import('../services/core-api/src/modules/jobs/jobs.callback.ts');
  const { dispatchJobToWorker } = await import('../services/core-api/src/modules/jobs/jobs.dispatcher.ts');
  const { failStalePendingJobs } = await import('../services/core-api/src/modules/jobs/jobs.reconcile.ts');
  const tx = (work: any) => w.db.transaction(work);

  /** A paid order with 2 units and 2 PENDING jobs created through the real path; job[0] holds a valid claim. */
  async function setup(table: 'razorpay_orders' | 'zoho_payment_sessions') {
    const { org, users: [user] } = await w.newOrgWithUsers(1);
    const pay = await w.addPayment(table, org, user);
    const made = await Promise.all([w.create(org, user), w.create(org, user)]);
    assert.ok(made.every((m) => m.ok));
    const [job, keep] = (made as Array<{ ok: true; jobId: string }>).map((m) => m.jobId);
    const claim = randomBytes(32).toString('hex');
    await w.q(`UPDATE system_jobs SET claim_token = $2, attempt = 1, lease_expires_at = CURRENT_TIMESTAMP + INTERVAL '10 minutes' WHERE id = $1`, [job, claim]);
    assert.equal((await w.row(table, pay.id)).used, 2);
    return { org, user, pay, job, keep, claim, table };
  }
  const settled = (table: 'razorpay_orders' | 'zoho_payment_sessions', id: string) => w.row(table, id);
  const marker = async (id: string) => (await w.q('SELECT status, entitlement_returned_at FROM system_jobs WHERE id = $1', [id])).rows[0];
  const failCb = (s: { job: string; claim: string }) => finalizeWorkerCallback(tx as never, {
    jobId: s.job, status: 'FAILED', result: {}, outputFileId: null, errorMessage: 'boom', claimToken: s.claim, attempt: 1,
  } as never).catch((e: any) => ({ rejected: e?.code ?? String(e) }));
  // Past the reconcile floor: a claimed job's lease ended 3 hours ago, an unclaimed one was last touched 3 hours ago.
  const ageOut = (id: string) => w.q(
    `UPDATE system_jobs SET created_at = CURRENT_TIMESTAMP - INTERVAL '3 hours', updated_at = CURRENT_TIMESTAMP - INTERVAL '3 hours',
       lease_expires_at = CASE WHEN claim_token IS NULL THEN NULL ELSE CURRENT_TIMESTAMP - INTERVAL '3 hours' END WHERE id = $1`, [id]);
  const sweep = () => failStalePendingJobs((sql, params) => w.db.query(sql, params), 30, tx as never);
  const failingDispatch = async (s: { org: string; job: string }) => {
    const realFetch = globalThis.fetch;
    globalThis.fetch = (async () => ({ ok: false, status: 503 })) as never;
    try {
      return await Promise.all(Array.from({ length: N }, () => dispatchJobToWorker({ jobId: s.job, orgId: s.org, jobType: 'ASTROLOGY_DEEP_REPORT', payload: {} })));
    } finally {
      globalThis.fetch = realFetch;
    }
  };
  const assertOnce = async (s: Awaited<ReturnType<typeof setup>>, how: string) => {
    const m = await marker(s.job);
    assert.equal(m.status, 'FAILED', `${how}: job FAILED`);
    assert.ok(m.entitlement_returned_at, `${how}: marker set`);
    assert.equal((await settled(s.table, s.pay.id)).used, 1, `${how}: used decremented exactly once`);
    assert.equal((await marker(s.keep)).status, 'PENDING', `${how}: the other job is untouched`);
  };

  for (const table of ['razorpay_orders', 'zoho_payment_sessions'] as const) {
    // Callback path: N parallel FAILED callbacks for one job.
    let s = await setup(table);
    const cb = await Promise.all(Array.from({ length: N }, () => failCb(s)));
    assert.ok(cb.every((r: any) => !r?.rejected), `no callback rejected: ${JSON.stringify(cb.find((r: any) => r?.rejected))}`);
    await assertOnce(s, `${table} callback`);
    await failCb(s);
    assert.equal((await settled(table, s.pay.id)).used, 1, 'a later callback changes nothing');
    // The freed unit is usable exactly once more.
    const again = await Promise.all(Array.from({ length: 4 }, () => w.create(s.org, s.user)));
    assert.equal(again.filter((r) => r.ok).length, 1, 'exactly one export uses the freed unit');
    assert.equal((await settled(table, s.pay.id)).used, 2);
    pass(`${table}: ${N} parallel FAILED callbacks return the unit exactly once`);

    // Dispatch-failed path.
    s = await setup(table);
    await failingDispatch(s);
    await assertOnce(s, `${table} dispatch`);
    pass(`${table}: ${N} parallel dispatch failures return the unit exactly once`);

    // Reconcile path.
    s = await setup(table);
    await ageOut(s.job);
    const swept = (await Promise.all(Array.from({ length: N }, sweep))) as string[][];
    assert.equal(swept.flat().filter((id) => id === s.job).length, 1, 'the job is swept by exactly one caller');
    await assertOnce(s, `${table} reconcile`);
    pass(`${table}: ${N} parallel reconcile sweeps return the unit exactly once`);

    // All three paths racing on one job. The job keeps its claim token and its lease ended 3 hours ago
    // (ageOut), so the claimed branch of the sweep predicate matches. The sweep is spied on: it must SELECT
    // the job, and it must then try the fenced UPDATE with the selected token, while the other paths run.
    s = await setup(table);
    await ageOut(s.job);
    const row = (await w.q('SELECT claim_token, lease_expires_at < CURRENT_TIMESTAMP - INTERVAL \'2 hours\' AS stale FROM system_jobs WHERE id = $1', [s.job])).rows[0];
    assert.equal(row.claim_token, s.claim, 'mixed fixture: the claim token is kept');
    assert.equal(row.stale, true, 'mixed fixture: the lease expired past the reconcile floor');
    const SWEEPS = 3;
    let seen = 0;
    let attempts = 0;
    let release!: () => void;
    const everySweepSaw = new Promise<void>((r) => { release = r; });
    const spyQuery = async (sql: string, params?: unknown[]) => {
      const res = await w.db.query(sql, params);
      if (/^\s*SELECT id, claim_token FROM system_jobs/.test(sql) && (res.rows as Array<{ id: string }>).some((r) => r.id === s.job)) {
        if (++seen === SWEEPS) release();
        await everySweepSaw; // hold every sweep at its SELECT until all of them saw the job
      }
      return res;
    };
    const spyTx = (work: any) => tx((q: any) => work(async (sql: string, params?: unknown[]) => {
      if (/^\s*UPDATE system_jobs SET status = 'FAILED'/.test(sql) && params?.[3] === s.job && params?.[4] === s.claim) attempts++;
      return q(sql, params);
    }));
    const sweepers = Array.from({ length: SWEEPS }, () => failStalePendingJobs(spyQuery as never, 30, spyTx as never));
    await everySweepSaw;
    const swept2 = await Promise.all([failingDispatch(s), ...Array.from({ length: 3 }, () => failCb(s)), ...sweepers]);
    const failedBySweep = (swept2.slice(-SWEEPS) as string[][]).flat().filter((id) => id === s.job).length;
    assert.equal(seen, SWEEPS, 'every sweep selected the job');
    assert.equal(attempts, SWEEPS, 'every sweep tried the fenced UPDATE for the job with its claim token');
    assert.ok(failedBySweep <= 1, 'at most one sweep fails the job');
    await assertOnce(s, `${table} mixed`);
    pass(`${table}: callback, dispatch failure and a reconcile sweep that selected and tried the job race; the unit returns exactly once`);
  }
}

main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
