/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * P0b: a FAILED job gives its report unit back exactly once; COMPLETED never does;
 * a returned unit cannot buy a free PDF. The REAL finalizeWorkerCallback,
 * dispatchJobToWorker and failStalePendingJobs run against report-units-model.ts.
 * Each case fails when the matching returnReportUnit()/reconsumeReportUnit() call is removed.
 *
 * Run: NODE_ENV=test npx tsx backend/tests/test-report-units-return.ts
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { World } from './report-units-model';
import { astrologyKey, randomSha256 } from './job-callback-helper';

const pass = (m: string) => console.log(`[PASS] ${m}`);

async function main() {
  const { db } = await import('../services/core-api/src/core/db/pool.ts');
  const { finalizeWorkerCallback } = await import('../services/core-api/src/modules/jobs/jobs.callback.ts');
  const { dispatchJobToWorker } = await import('../services/core-api/src/modules/jobs/jobs.dispatcher.ts');
  const { failStalePendingJobs } = await import('../services/core-api/src/modules/jobs/jobs.reconcile.ts');
  const { returnReportUnit } = await import('../services/core-api/src/modules/payments/entitlement.units.ts');

  let w = new World();
  (db as any).query = (s: string, p?: unknown[]) => w.query(s, p);
  const user = randomUUID();
  const fresh = () => { w = new World(); return w; };
  const failCb = (job: any, extra: Record<string, unknown> = {}) =>
    finalizeWorkerCallback(w.transaction as never, {
      jobId: job.id, status: 'FAILED', result: {}, outputFileId: null, errorMessage: 'boom',
      claimToken: job.claim_token, attempt: job.attempt, ...extra,
    } as never);
  const doneCb = (job: any, withFile = true) => {
    const key = astrologyKey(job.id, job.attempt);
    return finalizeWorkerCallback(w.transaction as never, {
      jobId: job.id, status: 'COMPLETED', outputFileId: null, errorMessage: null, claimToken: job.claim_token, attempt: job.attempt,
      result: withFile ? { file_name: key.split('/').pop(), file_size: 1024, storage_key: key, sha256: randomSha256() } : {},
    } as never);
  };

  for (const table of ['razorpay_orders', 'zoho_payment_sessions'] as const) {
    // 1. Worker reports FAILED: unit returns once, repeats change nothing.
    fresh();
    let pay = w.addPay(table, user);
    let j1 = w.addJobHolding(pay);
    w.addJobHolding(pay);
    assert.equal(pay.used, 2);
    assert.equal((await failCb(j1)).status, 'FAILED');
    assert.equal(pay.used, 1, `${table}: callback FAILED returns one unit`);
    assert.ok(j1.entitlement_returned_at);
    await failCb(j1);
    assert.equal(await returnReportUnit(w.query, j1.id), false);
    assert.equal(pay.used, 1, 'repeat does not double-return');
    pass(`${table}: callback FAILED returns the unit once`);
  }

  // 2. OWNER_NOT_RESOLVABLE downgrade (COMPLETED callback, owner not a member) returns the unit.
  fresh();
  let pay = w.addPay('razorpay_orders', user);
  let job = w.addJobHolding(pay, { payload: { ownerUserId: randomUUID() } });
  const out = await doneCb(job);
  assert.equal(out.status, 'FAILED');
  assert.equal(out.error_message, 'OWNER_NOT_RESOLVABLE');
  assert.equal(pay.used, 0, 'downgrade to FAILED returns the unit');
  await doneCb(job).catch(() => undefined);
  assert.equal(pay.used, 0);
  pass('OWNER_NOT_RESOLVABLE downgrade returns the unit once');

  // 3. COMPLETED never returns a unit, also on repeat.
  fresh();
  const owner = randomUUID();
  w.owners.add(owner);
  pay = w.addPay('razorpay_orders', user);
  job = w.addJobHolding(pay, { payload: { ownerUserId: owner } });
  assert.equal((await doneCb(job)).status, 'COMPLETED');
  assert.equal(pay.used, 1);
  assert.equal(job.entitlement_returned_at, null);
  assert.equal(await returnReportUnit(w.query, job.id), false, 'COMPLETED job is not returnable');
  await doneCb(job).catch(() => undefined);
  assert.equal(pay.used, 1);
  pass('COMPLETED keeps its unit');

  // 4. Dispatch failure returns the unit once (PENDING -> FAILED), repeat does nothing.
  fresh();
  pay = w.addPay('zoho_payment_sessions', user);
  job = w.addJobHolding(pay);
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async () => ({ ok: false, status: 503 })) as never;
  try {
    assert.equal(await dispatchJobToWorker({ jobId: job.id, orgId: job.org_id, jobType: job.job_type, payload: {} }), false);
    assert.equal(job.status, 'FAILED');
    assert.equal(pay.used, 0, 'dispatch failure returns the unit');
    await dispatchJobToWorker({ jobId: job.id, orgId: job.org_id, jobType: job.job_type, payload: {} });
    assert.equal(pay.used, 0, 'second dispatch failure does not double-return');
  } finally {
    globalThis.fetch = realFetch;
  }
  pass('dispatch failure returns the unit once');

  // 5. Reconcile sweep returns the unit per swept job, once.
  fresh();
  pay = w.addPay('razorpay_orders', user);
  const stale = w.addJobHolding(pay, { stale: true });
  const fine = w.addJobHolding(pay);
  const none = w.addJob({ stale: true }); // unpaid/superadmin job: nothing to return
  const ids = await w.transaction(q => failStalePendingJobs(q, 30));
  assert.deepEqual(ids.sort(), [stale.id, none.id].sort());
  assert.equal(pay.used, 1, 'only the swept paid job returns a unit');
  assert.equal(fine.status, 'PENDING');
  assert.deepEqual(await w.transaction(q => failStalePendingJobs(q, 30)), []);
  assert.equal(await returnReportUnit(w.query, stale.id), false);
  assert.equal(pay.used, 1);
  pass('reconcile returns the unit once per swept job');

  // 6. Hazard: FAILED -> COMPLETED with the valid token after the unit was returned.
  fresh();
  const o6 = randomUUID();
  w.owners.add(o6);
  pay = w.addPay('razorpay_orders', user);
  let a = w.addJobHolding(pay, { payload: { ownerUserId: o6 } });
  await failCb(a);
  assert.equal(pay.used, 0);
  // 6a. The unit is still free: the late success takes it again (no free PDF, no leak).
  assert.equal((await doneCb(a)).status, 'COMPLETED');
  assert.equal(pay.used, 1, 're-consumed');
  assert.equal(a.entitlement_returned_at, null);
  pass('late success after a returned unit re-consumes it');
  // 6b. The unit went to someone else meanwhile: callback rejected, job stays FAILED.
  fresh();
  pay = w.addPay('razorpay_orders', user);
  a = w.addJobHolding(pay, { payload: { ownerUserId: o6 } });
  w.owners.add(o6);
  w.addJobHolding(pay);
  await failCb(a);
  w.addJobHolding(pay); // the returned unit is used by a newer job
  assert.equal(pay.used, 2);
  await assert.rejects(() => doneCb(a), (e: any) => e.code === 'ENTITLEMENT_RETURNED' && e.status === 409);
  assert.equal(a.status, 'FAILED');
  assert.equal(pay.used, 2, 'no free unit');
  assert.ok(a.entitlement_returned_at, 'marker kept');
  pass('late success with no unit left is rejected, job stays FAILED');
  // 6c. Refunded meanwhile: rejected as well.
  fresh();
  w.owners.add(o6);
  pay = w.addPay('zoho_payment_sessions', user);
  a = w.addJobHolding(pay, { payload: { ownerUserId: o6 } });
  await failCb(a);
  pay.status = 'REFUNDED';
  pay.refundedAt = 1;
  await assert.rejects(() => doneCb(a), (e: any) => e.code === 'ENTITLEMENT_RETURNED');
  assert.equal(a.status, 'FAILED');
  assert.equal(pay.used, 0);
  pass('late success after a refund is rejected');

  // 7. Jobs without a unit (superadmin / unpaid) fail and complete as before.
  fresh();
  w.owners.add(o6);
  const free = w.addJob({ payload: { ownerUserId: o6 } });
  await failCb(free);
  assert.equal((await doneCb(free)).status, 'COMPLETED');
  pass('jobs without a unit are unaffected');
}

main().catch((e) => { console.error(e); process.exit(1); });
