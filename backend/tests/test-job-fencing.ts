/**
 * Offline test: claim, lease, fencing token, immutable COMPLETED, output checks, reconcile.
 * An in-memory fake applies only the predicates that appear in the SQL text, so removing a
 * predicate from the SQL changes the result. The PostgreSQL twin is in test-worker-callback-replay.ts.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { finalizeWorkerCallback, type CallbackTransaction } from '../services/core-api/src/modules/jobs/jobs.callback';
import { claimJob, releaseClaim } from '../services/core-api/src/modules/jobs/jobs.claim';
import { failStalePendingJobs } from '../services/core-api/src/modules/jobs/jobs.reconcile';
import { createReportJob } from '../services/core-api/src/modules/jobs/jobs.create';

const ORG = randomUUID();
const OWNER = randomUUID();
const sha = () => randomBytes(32).toString('hex');

class Store {
  now = 1_000_000;
  job: Record<string, any>;
  media: Record<string, any>[] = [];
  constructor(status = 'PENDING', type = 'ASTROLOGY_DEEP_REPORT') {
    this.job = { id: randomUUID(), org_id: ORG, job_type: type, status, payload: { ownerUserId: OWNER, isPublicReport: false },
      result: {}, claim_token: null, lease_expires_at: null, attempt: 0, output_sha256: null, created_at: 0 };
  }
  leaseFree() { return this.job.lease_expires_at === null || this.job.lease_expires_at < this.now; }
  query = async (sql: string, p: unknown[] = []) => {
    const rows = (r: any[]) => ({ rows: r, rowCount: r.length, command: 'X' });
    const j = this.job;
    if (/^UPDATE system_jobs SET claim_token = \$2/.test(sql)) {
      if (sql.includes("status = 'PENDING'") && j.status !== 'PENDING') return rows([]);
      if (sql.includes('lease_expires_at < CURRENT_TIMESTAMP') && !this.leaseFree()) return rows([]);
      Object.assign(j, { claim_token: p[1], attempt: sql.includes('attempt = attempt + 1') ? j.attempt + 1 : j.attempt, lease_expires_at: this.now + Number(p[2]) * 1000 });
      return rows([{ attempt: j.attempt }]);
    }
    if (/^UPDATE system_jobs SET claim_token = NULL, lease_expires_at = NULL/.test(sql)) {
      if (sql.includes("status = 'PENDING'") && j.status !== 'PENDING') return rows([]);
      if (sql.includes('claim_token = $2') && j.claim_token !== p[1]) return rows([]);
      if (sql.includes('attempt = $3') && j.attempt !== p[2]) return rows([]);
      Object.assign(j, { claim_token: null, lease_expires_at: null });
      return rows([{ id: j.id }]);
    }
    if (/^SELECT status FROM system_jobs/.test(sql)) return rows([{ status: j.status }]);
    if (/FROM system_jobs WHERE id = \$1 FOR UPDATE/.test(sql)) return rows([{ ...j }]);
    if (/FROM users WHERE id/.test(sql) || /FROM organization_members/.test(sql)) return rows([{ id: OWNER, user_id: OWNER }]);
    if (/INSERT INTO media_files/.test(sql)) {
      const row = { id: randomUUID(), storage_key: p[5] }; this.media.push(row); return rows([row]);
    }
    if (/^UPDATE system_jobs SET entitlement_returned_at/.test(sql)) return rows([]); // no unit on this job
    if (/^UPDATE system_jobs SET status = \$1/.test(sql)) {
      Object.assign(j, { status: p[0], result: JSON.parse(p[1] as string), output_file_id: p[2], error_message: p[3],
        output_sha256: p[5], output_size: p[6], lease_expires_at: null });
      return rows([{ ...j }]);
    }
    // Mirrors jobs.reconcile.ts: claimed Cloud Tasks job whose lease ended at least p[0] minutes ago.
    const stale = () => j.status === 'PENDING' && j.claim_token !== null && (p[1] as string[]).includes(j.job_type)
      && j.lease_expires_at !== null && j.lease_expires_at < this.now - Number(p[0]) * 60_000;
    if (/^SELECT id, claim_token FROM system_jobs WHERE status = 'PENDING'/.test(sql)) {
      return rows(stale() && !(p[3] as string[]).includes(j.id) ? [{ id: j.id, claim_token: j.claim_token }] : []);
    }
    if (/^UPDATE system_jobs SET status = 'FAILED'/.test(sql)) {
      // The token selected by the sweep is re-checked, so a claim taken in between is left alone.
      if (!stale() || p[3] !== j.id || (sql.includes('claim_token IS NOT DISTINCT FROM $5') && j.claim_token !== p[4])) return rows([]);
      Object.assign(j, { status: 'FAILED', claim_token: null, attempt: j.attempt + 1, lease_expires_at: null });
      return rows([{ id: j.id }]);
    }
    throw new Error('unexpected sql ' + sql);
  };
  tx: CallbackTransaction = work => work(this.query);
  key(attempt: number, zone = 'private') { return `${zone}/astrology_reports/horoscope_${this.job.id}_a${attempt}.pdf`; }
  cb(c: { claimToken: string; attempt: number }, over: Record<string, any> = {}, status: 'COMPLETED' | 'FAILED' = 'COMPLETED') {
    const key = over.storage_key ?? this.key(c.attempt);
    return { jobId: this.job.id, status, outputFileId: null, errorMessage: status === 'FAILED' ? 'x' : null, ...c,
      result: { file_name: key.split('/').pop(), file_size: 2048, storage_key: key, sha256: sha(), ...over } };
  }
}
const claimed = async (s: Store) => {
  const c = await claimJob(s.query, s.job.id);
  assert.equal(c.state, 'CLAIMED');
  return c as { state: 'CLAIMED'; claimToken: string; attempt: number };
};
const rejects = (p: Promise<unknown>, code: string) => assert.rejects(p, (e: any) => e.code === code && [400, 409].includes(e.status));

test('claim: one holder per lease, new attempt and token after expiry, terminal states skip', async () => {
  const s = new Store();
  const a = await claimed(s);
  assert.equal(a.attempt, 1);
  assert.match(a.claimToken, /^[0-9a-f]{64}$/);
  assert.equal((await claimJob(s.query, s.job.id)).state, 'LEASE_HELD', 'duplicate delivery during the lease');
  s.now += 301_000;
  const b = await claimed(s);
  assert.equal(b.attempt, 2);
  assert.notEqual(b.claimToken, a.claimToken);
  for (const status of ['COMPLETED', 'FAILED']) {
    const done = new Store(status);
    assert.equal((await claimJob(done.query, done.job.id)).state, status);
    assert.equal(done.job.claim_token, null, 'terminal job is never re-claimed');
  }
  const none = new Store();
  none.query = async (sql: string) => ({ rows: /^SELECT status/.test(sql) || /^UPDATE/.test(sql) ? [] : [], rowCount: 0, command: 'X' });
  assert.equal((await claimJob(none.query, randomUUID())).state, 'NOT_FOUND');
});

test('release: the holder gives the claim back, the next delivery claims at once (review v1 #2)', async () => {
  const s = new Store();
  const a = await claimed(s);
  assert.equal((await claimJob(s.query, s.job.id)).state, 'LEASE_HELD', 'lease blocks the retry');
  assert.equal(await releaseClaim(s.query, s.job.id, 'f'.repeat(64), a.attempt), false, 'wrong token cannot release');
  assert.equal(await releaseClaim(s.query, s.job.id, a.claimToken, a.attempt + 1), false, 'wrong attempt cannot release');
  assert.equal(await releaseClaim(s.query, s.job.id, '', a.attempt), false, 'empty token cannot release');
  assert.equal(s.job.lease_expires_at > s.now, true, 'lease untouched by refused releases');
  assert.equal(await releaseClaim(s.query, s.job.id, a.claimToken, a.attempt), true);
  await rejects(finalizeWorkerCallback(s.tx, s.cb(a)), 'STALE_CLAIM');
  const b = await claimed(s);
  assert.equal(b.attempt, 2, 'retry is a new attempt with its own token');
  assert.notEqual(b.claimToken, a.claimToken);
  s.job.status = 'COMPLETED';
  assert.equal(await releaseClaim(s.query, s.job.id, b.claimToken, b.attempt), false, 'a final job is never released');
});

test('wrong, missing or stale fencing token is rejected and changes nothing', async () => {
  const s = new Store();
  const a = await claimed(s);
  for (const bad of [{ ...a, claimToken: randomBytes(32).toString('hex') }, { ...a, claimToken: '' }, { ...a, attempt: 2 }, { ...a, attempt: '1' as any }]) {
    await rejects(finalizeWorkerCallback(s.tx, s.cb(bad)), 'STALE_CLAIM');
  }
  assert.equal(s.job.status, 'PENDING');
  assert.equal(s.media.length, 0);
  // A slow first worker after its lease expired: the second claim replaced the token.
  s.now += 301_000;
  const b = await claimed(s);
  await rejects(finalizeWorkerCallback(s.tx, s.cb(a)), 'STALE_CLAIM');
  assert.equal((await finalizeWorkerCallback(s.tx, s.cb(b))).status, 'COMPLETED');
  // The old token stays useless after COMPLETED, even for a FAILED report.
  await rejects(finalizeWorkerCallback(s.tx, s.cb(a, {}, 'FAILED')), 'STALE_CLAIM');
  assert.equal(s.job.status, 'COMPLETED');
});

test('job without a claim (legacy or dispatch-failed row) cannot be completed', async () => {
  const s = new Store();
  await rejects(finalizeWorkerCallback(s.tx, s.cb({ claimToken: 'x'.repeat(64), attempt: 0 })), 'STALE_CLAIM');
  await rejects(finalizeWorkerCallback(s.tx, s.cb({ claimToken: '', attempt: 0 })), 'STALE_CLAIM');
});

test('duplicate delivery after a lost acknowledgement keeps the original output, key, hash and media row', async () => {
  const s = new Store();
  const a = await claimed(s);
  const first = s.cb(a);
  const done = await finalizeWorkerCallback(s.tx, first);
  const snapshot = JSON.stringify({ key: done.result.storage_key, sha: done.output_sha256, file: done.output_file_id, media: s.media });
  // The ack was lost: the queue delivers again. The claim reports COMPLETED, so a correct worker stops here.
  assert.equal((await claimJob(s.query, s.job.id)).state, 'COMPLETED');
  // Same callback again (ack lost on the callback itself): idempotent.
  const again = await finalizeWorkerCallback(s.tx, first);
  assert.equal(again.output_file_id, done.output_file_id);
  // A worker that re-rendered anyway: same token but other bytes, or a newer attempt: rejected.
  await rejects(finalizeWorkerCallback(s.tx, s.cb(a, { storage_key: s.key(1) })), 'CHECKSUM_MISMATCH');
  await rejects(finalizeWorkerCallback(s.tx, s.cb({ claimToken: a.claimToken, attempt: 2 })), 'STALE_CLAIM');
  await rejects(finalizeWorkerCallback(s.tx, s.cb({ claimToken: randomBytes(32).toString('hex'), attempt: 2 })), 'STALE_CLAIM');
  const late = await finalizeWorkerCallback(s.tx, s.cb(a, {}, 'FAILED'));
  assert.equal(late.status, 'COMPLETED');
  assert.equal(JSON.stringify({ key: s.job.result.storage_key, sha: s.job.output_sha256, file: s.job.output_file_id, media: s.media }), snapshot);
  assert.equal(s.media.length, 1, 'media_files registered exactly once');
});

test('FAILED becomes COMPLETED only with the valid token; reconcile invalidates it', async () => {
  const s = new Store();
  const a = await claimed(s);
  assert.equal((await finalizeWorkerCallback(s.tx, s.cb(a, {}, 'FAILED'))).status, 'FAILED');
  assert.equal((await finalizeWorkerCallback(s.tx, s.cb(a, {}, 'FAILED'))).status, 'FAILED', 'repeat FAILED is idempotent');
  assert.equal((await finalizeWorkerCallback(s.tx, s.cb(a))).status, 'COMPLETED', 'valid token may replace FAILED');

  const r = new Store();
  r.job.created_at = 0;
  const w = await claimed(r);
  r.now += 301_000;
  assert.deepEqual(await failStalePendingJobs(r.query, 30), [], 'lease just ended: the retry chain may still deliver, the sweep waits for the floor');
  r.now += 31 * 60_000; // lease ended over the floor ago, job stuck: the sweep fails it
  assert.deepEqual(await failStalePendingJobs(r.query, 30), [r.job.id]);
  assert.equal(r.job.claim_token, null);
  assert.equal(r.job.attempt, w.attempt + 1);
  await rejects(finalizeWorkerCallback(r.tx, r.cb(w)), 'STALE_CLAIM');
  assert.equal(r.job.status, 'FAILED', 'late callback after reconcile changes nothing');
  assert.equal(r.media.length, 0);
});

test('reconcile leaves a job with a live lease alone', async () => {
  const s = new Store();
  await claimed(s);
  assert.deepEqual(await failStalePendingJobs(s.query, 30), []);
  assert.equal(s.job.status, 'PENDING');
});

test('storage_key must be the job and attempt bound key; sha256 and size are required', async () => {
  const s = new Store();
  const a = await claimed(s);
  const other = randomUUID();
  const bad: Array<[string, Record<string, any>, string]> = [
    ['other job', { storage_key: `private/astrology_reports/horoscope_${other}_a1.pdf` }, 'STORAGE_KEY_REJECTED'],
    ['other attempt', { storage_key: s.key(2) }, 'STORAGE_KEY_REJECTED'],
    ['public zone', { storage_key: s.key(1, 'public') }, 'STORAGE_KEY_REJECTED'],
    ['traversal', { storage_key: `private/astrology_reports/../x/horoscope_${s.job.id}_a1.pdf` }, 'STORAGE_KEY_REJECTED'],
    ['other prefix', { storage_key: `private/invoices/horoscope_${s.job.id}_a1.pdf` }, 'STORAGE_KEY_REJECTED'],
    ['missing key', { storage_key: undefined, file_name: 'a.pdf' }, 'STORAGE_KEY_REJECTED'],
    ['file name differs', { file_name: 'other.pdf' }, 'FILE_NAME_MISMATCH'],
    ['no sha256', { sha256: undefined }, 'CHECKSUM_REQUIRED'],
    ['short sha256', { sha256: 'abc' }, 'CHECKSUM_REQUIRED'],
    ['non-hex sha256', { sha256: 'z'.repeat(64) }, 'CHECKSUM_REQUIRED'],
    ['zero size', { file_size: 0 }, 'SIZE_REQUIRED'],
  ];
  for (const [label, over, code] of bad) {
    const input = s.cb(a, over);
    if ('storage_key' in over && over.storage_key === undefined) delete (input.result as any).storage_key;
    await assert.rejects(finalizeWorkerCallback(s.tx, input), (e: any) => e.code === code && e.status === 400, label);
  }
  assert.equal(s.job.status, 'PENDING', 'every rejection leaves the job claimable');
  assert.equal(s.media.length, 0);
  // Only a server-marked public report may use the public zone.
  s.job.payload.isPublicReport = true;
  assert.equal((await finalizeWorkerCallback(s.tx, s.cb(a, { storage_key: s.key(1, 'public') }))).status, 'COMPLETED');
  assert.equal(s.media[0].storage_key, s.key(1, 'public'));
});

test('invoice key shape is validated too, and the recorded hash is the one reported', async () => {
  const s = new Store('PENDING', 'PDF_INVOICE');
  const a = await claimed(s);
  const good = `private/invoices/invoice_INV-1_${s.job.id}_a1.pdf`;
  for (const key of [`private/invoices/invoice__${s.job.id}_a1.pdf`, `private/invoices/invoice_a/b_${s.job.id}_a1.pdf`, `private/invoices/invoice_INV-1_${randomUUID()}_a1.pdf`]) {
    await rejects(finalizeWorkerCallback(s.tx, s.cb(a, { storage_key: key })), 'STORAGE_KEY_REJECTED');
  }
  const input = s.cb(a, { storage_key: good });
  const done = await finalizeWorkerCallback(s.tx, input);
  assert.equal(done.output_sha256, input.result.sha256);
  assert.equal(done.output_size, 2048);
});

test('queue mode refuses non-idempotent job types; direct mode keeps them', async () => {
  const deps = { transaction: (work: any) => work(async () => ({ rows: [{ id: randomUUID() }] })), dispatch: async () => true };
  const make = (jobType: string) => createReportJob({ jobType, payload: {}, userId: OWNER, claimedOrgId: ORG, superAdmin: true }, deps as any);
  process.env.JOB_DISPATCH_MODE = 'cloud-tasks';
  try {
    for (const t of ['BULK_IMPORT', 'OCR_EXTRACT']) {
      const r: any = await make(t);
      assert.equal(r.ok, false);
      assert.equal(r.code, 'JOB_TYPE_NOT_QUEUEABLE');
    }
    assert.equal(((await make('PDF_REPORT')) as any).ok, true);
  } finally { delete process.env.JOB_DISPATCH_MODE; }
  assert.equal(((await make('BULK_IMPORT')) as any).ok, true);
});
