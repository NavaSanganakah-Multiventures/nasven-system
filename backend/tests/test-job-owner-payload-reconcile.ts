/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Offline test: dispatch payload owner is the authenticated caller, and the
 * stale PENDING job sweep. No database.
 */
import crypto from 'node:crypto';
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildJobPayload } from '../services/core-api/src/modules/jobs/jobs.policy';
import { failStalePendingJobs, ORPHAN_EXTRA_MINUTES, RECONCILE_JOB_TYPES, staleMinutes } from '../services/core-api/src/modules/jobs/jobs.reconcile';

const CALLER = '22222222-2222-4222-8222-222222222222';

test('a client-supplied ownerUserId is replaced by the caller id', () => {
  const p = buildJobPayload({ ownerUserId: 'attacker', invoiceId: 'I1' }, CALLER);
  assert.equal(p.ownerUserId, CALLER);
  assert.equal(p.invoiceId, 'I1');
});

test('client public/private flags are dropped in any spelling and the report is private', () => {
  for (const key of ['isPublicReport', 'is_public', 'public', 'IsPublic', 'OWNER_USER_ID', 'ownerUserId']) {
    const p = buildJobPayload({ [key]: key.startsWith('OWNER') ? 'attacker' : true, keep: 1 }, CALLER);
    assert.equal(p.isPublicReport, false, key);
    assert.equal(p.ownerUserId, CALLER, key);
    assert.equal(p.keep, 1);
    assert.equal(Object.keys(p).filter(k => k.toLowerCase().replace(/[^a-z]/g, '') === key.toLowerCase().replace(/[^a-z]/g, '')).length <= 1, true, key);
    assert.equal(JSON.stringify(p).includes('true'), false, key);
  }
});

test('non-object payloads become an owner-only private payload and the input is not mutated', () => {
  assert.deepEqual(buildJobPayload(null, CALLER), { ownerUserId: CALLER, isPublicReport: false });
  assert.deepEqual(buildJobPayload([1], CALLER), { ownerUserId: CALLER, isPublicReport: false });
  const raw = { ownerUserId: 'x' };
  buildJobPayload(raw, CALLER);
  assert.equal(raw.ownerUserId, 'x');
});

test('sweep threshold is clamped and the query only touches old PENDING rows', async () => {
  delete process.env.JOB_RECONCILE_MIN_MINUTES;
  assert.equal(staleMinutes(undefined), 60);
  assert.equal(staleMinutes(1), 60, 'a caller cannot sweep younger than the floor');
  assert.equal(staleMinutes(16), 60, 'above the 15.5 minute worst retry chain plus queue wait');
  assert.equal(staleMinutes(90), 90);
  assert.equal(staleMinutes(999999), 1440);
  process.env.JOB_RECONCILE_MIN_MINUTES = '30';
  assert.equal(staleMinutes(undefined), 30, 'JOB_RECONCILE_MIN_MINUTES moves the floor');
  assert.equal(staleMinutes(1), 30);
  for (const bad of ['5', '0', 'abc', '2000', '45.5']) {
    process.env.JOB_RECONCILE_MIN_MINUTES = bad;
    assert.equal(staleMinutes(undefined), 60, `invalid floor ${bad} falls back to 60`);
  }
  delete process.env.JOB_RECONCILE_MIN_MINUTES;
  let seen: { sql: string; params: unknown[] } | null = null;
  const ids = await failStalePendingJobs(async (sql, params = []) => {
    if (/entitlement_returned_at/.test(sql)) return { rows: [], rowCount: 0, command: 'UPDATE' } as any; // unit return: no paid job here
    if (/^SELECT id, claim_token FROM system_jobs/.test(sql)) {
      seen = { sql, params };
      return { rows: [{ id: 'a', claim_token: 't1' }, { id: 'b', claim_token: null }], rowCount: 2, command: 'SELECT' } as any;
    }
    return { rows: [{ id: params[3] }], rowCount: 1, command: 'UPDATE' } as any;
  }, 30);
  assert.deepEqual(ids, ['a', 'b']);
  assert.match(seen!.sql, /status = 'PENDING'/);
  assert.match(seen!.sql, /claim_token IS NOT NULL/);
  assert.match(seen!.sql, /lease_expires_at < CURRENT_TIMESTAMP - make_interval/);
  assert.doesNotMatch(seen!.sql, /created_at/, 'queue wait must not fail a job');
  assert.match(seen!.sql, /claim_token IS NULL AND updated_at < CURRENT_TIMESTAMP - make_interval\(mins => \$1::int \+ \$3::int\)/);
  assert.equal(ORPHAN_EXTRA_MINUTES, 120);
  assert.deepEqual(seen!.params, [30, RECONCILE_JOB_TYPES, ORPHAN_EXTRA_MINUTES, []]);
});

function fakeContext(secret: string | undefined) {
  return {
    req: {
      method: 'POST',
      header: (name: string) => (name.toLowerCase() === 'x-internal-secret' ? secret : undefined),
      json: async () => ({}),
    },
    json: (body: unknown, status = 200) => ({ body, status }),
  } as any;
}

/** Runs the route guard; returns the guard's own response, or 'next' when it let the request through. */
async function guard(secret: string | undefined): Promise<any> {
  const { reconcileAuthMiddleware } = await import('../services/core-api/src/modules/jobs/jobs.routes');
  let passed = false;
  const res = await reconcileAuthMiddleware(fakeContext(secret), async () => { passed = true; });
  return passed ? 'next' : res;
}

const dedicatedProbe = crypto.randomBytes(8).toString('hex');

test('reconcile route rejects a missing or wrong secret and never reaches the handler', async () => {
  const { env } = await import('../services/core-api/src/core/config/env');
  delete process.env.JOB_RECONCILE_SECRET;
  delete process.env.SCHEDULER_AUTH;
  assert.equal((await guard(dedicatedProbe)).status, 503, 'no explicit mode: denied');
  process.env.SCHEDULER_AUTH = 'secret';
  assert.equal((await guard(undefined)).status, 401);
  assert.equal((await guard('wrong')).status, 403);
  assert.equal((await guard(env.INTERNAL_WORKER_SECRET)).status, 403, 'worker secret is never accepted, even with no dedicated secret');
  // With a dedicated secret, the worker's own secret no longer works.
  const dedicated = crypto.randomBytes(24).toString('hex');
  process.env.JOB_RECONCILE_SECRET = dedicated;
  try {
    assert.equal((await guard(env.INTERNAL_WORKER_SECRET)).status, 403);
    assert.equal(await guard(dedicated), 'next');
  } finally {
    delete process.env.JOB_RECONCILE_SECRET;
    delete process.env.SCHEDULER_AUTH;
  }
});

test('cloud-tasks mode refuses reconcile without JOB_RECONCILE_SECRET, even with the worker secret (review v1 #4)', async () => {
  const { env } = await import('../services/core-api/src/core/config/env');
  delete process.env.JOB_RECONCILE_SECRET;
  process.env.JOB_DISPATCH_MODE = 'cloud-tasks';
  process.env.SCHEDULER_AUTH = 'secret';
  try {
    assert.equal((await guard(env.INTERNAL_WORKER_SECRET)).status, 403);
    assert.equal((await guard(undefined)).status, 401);
  } finally {
    delete process.env.JOB_DISPATCH_MODE;
    delete process.env.SCHEDULER_AUTH;
  }
});
