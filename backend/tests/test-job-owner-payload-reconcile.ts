/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Offline test: dispatch payload owner is the authenticated caller, and the
 * stale PENDING job sweep. No database.
 */
import crypto from 'node:crypto';
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildJobPayload } from '../services/core-api/src/modules/jobs/jobs.policy';
import { failStalePendingJobs, staleMinutes } from '../services/core-api/src/modules/jobs/jobs.reconcile';

const CALLER = '22222222-2222-4222-8222-222222222222';

test('a client-supplied ownerUserId is replaced by the caller id', () => {
  const p = buildJobPayload({ ownerUserId: 'attacker', invoiceId: 'I1' }, { userId: CALLER });
  assert.equal(p.ownerUserId, CALLER);
  assert.equal(p.invoiceId, 'I1');
});

test('without a caller id no ownerUserId survives', () => {
  assert.equal('ownerUserId' in buildJobPayload({ ownerUserId: 'attacker' }, undefined), false);
  assert.equal('ownerUserId' in buildJobPayload({ ownerUserId: 'attacker' }, { userId: 42 }), false);
});

test('non-object payloads become an empty object and the input is not mutated', () => {
  assert.deepEqual(buildJobPayload(null, { userId: CALLER }), { ownerUserId: CALLER });
  assert.deepEqual(buildJobPayload([1], { userId: CALLER }), { ownerUserId: CALLER });
  const raw = { ownerUserId: 'x' };
  buildJobPayload(raw, { userId: CALLER });
  assert.equal(raw.ownerUserId, 'x');
});

test('sweep threshold is clamped and the query only touches old PENDING rows', async () => {
  assert.equal(staleMinutes(undefined), 30);
  assert.equal(staleMinutes(1), 20);
  assert.equal(staleMinutes(16), 20, 'above the 15.5 minute worst retry chain');
  assert.equal(staleMinutes(999999), 1440);
  let seen: { sql: string; params: unknown[] } | null = null;
  const ids = await failStalePendingJobs(async (sql, params = []) => {
    seen = { sql, params };
    return { rows: [{ id: 'a' }, { id: 'b' }], rowCount: 2, command: 'UPDATE' } as any;
  }, 30);
  assert.deepEqual(ids, ['a', 'b']);
  assert.match(seen!.sql, /status = 'PENDING'/);
  assert.match(seen!.sql, /created_at </);
  assert.deepEqual(seen!.params, [30]);
});

function fakeContext(secret: string | undefined) {
  return {
    req: {
      header: (name: string) => (name.toLowerCase() === 'x-internal-secret' ? secret : undefined),
      json: async () => ({}),
    },
    json: (body: unknown, status = 200) => ({ body, status }),
  } as any;
}

test('reconcile rejects a missing or wrong secret with 403 and touches nothing', async () => {
  const { env } = await import('../services/core-api/src/core/config/env');
  const { reconcileStaleJobs } = await import('../services/core-api/src/modules/jobs/jobs.reconcile');
  delete process.env.JOB_RECONCILE_SECRET;
  assert.equal((await reconcileStaleJobs(fakeContext(undefined))).status, 403);
  assert.equal((await reconcileStaleJobs(fakeContext('wrong'))).status, 403);
  // With a dedicated secret, the worker's own secret no longer works.
  process.env.JOB_RECONCILE_SECRET = crypto.randomBytes(24).toString('hex');
  try {
    assert.equal((await reconcileStaleJobs(fakeContext(env.INTERNAL_WORKER_SECRET))).status, 403);
  } finally {
    delete process.env.JOB_RECONCILE_SECRET;
  }
});
