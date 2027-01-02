/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Offline test: worker callback uploader is the job owner only, and replay rules.
 * A small in-memory fake stands in for the transaction (no PostgreSQL).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { finalizeWorkerCallback, type CallbackTransaction } from '../services/core-api/src/modules/jobs/jobs.callback';

const CLAIM = 'c'.repeat(64);
const ORG = '11111111-1111-4111-8111-111111111111';
const OWNER = '22222222-2222-4222-8222-222222222222';
const OTHER = '33333333-3333-4333-8333-333333333333';

function fake(payload: Record<string, unknown>, members: string[], status = 'PENDING', users: string[] = members) {
  const state = { job: { id: 'j', org_id: ORG, job_type: 'PDF_REPORT', payload, status, result: {}, claim_token: CLAIM, attempt: 1 } as any, media: [] as any[], files: [] as any[] };
  const transaction: CallbackTransaction = async (work) => work(async (sql, params = []) => {
    const rows = (r: any[]) => ({ rows: r, rowCount: r.length, command: 'X' });
    if (/FROM system_jobs WHERE id = \$1 FOR UPDATE/.test(sql)) return rows([state.job]);
    if (/FROM users WHERE id = \$1/.test(sql)) {
      return rows(users.filter((u) => u === params[0]).map((id) => ({ id })));
    }
    if (/FROM organization_members/.test(sql)) {
      // A fallback query would not filter on the owner; the fake returns the first member then.
      const filtered = /user_id = \$2/.test(sql) && !/ORDER BY/.test(sql);
      const pool = filtered ? members.filter((m) => m === params[1]) : members;
      return rows(pool.slice(0, 1).map((user_id) => ({ user_id })));
    }
    if (/FROM media_files WHERE id = \$1/.test(sql)) {
      // Mirrors the real filter: id, org, uploader and storage key must all match.
      return rows(state.files.filter((f) => f.id === params[0] && f.org_id === params[1] && f.uploaded_by === params[2] && f.storage_key === params[3]));
    }
    if (/INSERT INTO media_files/.test(sql)) {
      const row = { id: `m${state.media.length + 1}`, uploaded_by: params[1] };
      state.media.push(row);
      return rows([row]);
    }
    if (/UPDATE system_jobs SET entitlement_returned_at/.test(sql)) return rows([]); // no unit on this job
    if (/UPDATE system_jobs/.test(sql)) {
      state.job = { ...state.job, status: params[0], result: JSON.parse(params[1] as string),
        output_file_id: params[2], error_message: params[3] };
      return rows([state.job]);
    }
    throw new Error(`unexpected sql ${sql}`);
  });
  return { state, transaction };
}

const done = {
  jobId: 'j', status: 'COMPLETED' as const, outputFileId: null, errorMessage: null, claimToken: CLAIM, attempt: 1,
  result: { file_name: 'invoice_I1_j_a1.pdf', file_size: 3, storage_key: 'private/invoices/invoice_I1_j_a1.pdf', sha256: 'a'.repeat(64) },
};

test('owner who is an org member becomes the uploader', async () => {
  const { state, transaction } = fake({ ownerUserId: OWNER }, [OTHER, OWNER]);
  const job = await finalizeWorkerCallback(transaction, done);
  assert.equal(job.status, 'COMPLETED');
  assert.equal(state.media[0].uploaded_by, OWNER);
});

test('ownerUserId set by Core may be an existing user outside the org (superadmin, astrology auth)', async () => {
  const { state, transaction } = fake({ ownerUserId: OWNER }, [OTHER], 'PENDING', [OWNER, OTHER]);
  const job = await finalizeWorkerCallback(transaction, done);
  assert.equal(job.status, 'COMPLETED');
  assert.equal(state.media[0].uploaded_by, OWNER);
});

test('ownerUserId that is not a user does not fall back to another member', async () => {
  const { state, transaction } = fake({ ownerUserId: OWNER }, [OTHER], 'PENDING', [OTHER]);
  const job = await finalizeWorkerCallback(transaction, done);
  assert.equal(state.media.length, 0);
  assert.equal(job.status, 'FAILED');
  assert.equal(job.error_message, 'Output owner not resolvable');
  assert.equal(job.output_file_id, null);
});

test('client-supplied userId / uploadedBy must be an org member', async () => {
  for (const key of ['userId', 'uploadedBy']) {
    const ok = fake({ [key]: OWNER }, [OWNER]);
    assert.equal((await finalizeWorkerCallback(ok.transaction, done)).status, 'COMPLETED');
    assert.equal(ok.state.media[0].uploaded_by, OWNER);
    const bad = fake({ [key]: OWNER }, [OTHER], 'PENDING', [OWNER, OTHER]);
    const job = await finalizeWorkerCallback(bad.transaction, done);
    assert.equal(bad.state.media.length, 0);
    assert.equal(job.status, 'FAILED');
  }
});

test('missing or malformed owner does not fall back to the first member', async () => {
  for (const payload of [{}, { ownerUserId: 'not-a-uuid' }]) {
    const { state, transaction } = fake(payload, [OTHER, OWNER]);
    const job = await finalizeWorkerCallback(transaction, done);
    assert.equal(state.media.length, 0);
    assert.equal(job.status, 'FAILED');
  }
});

test('replay after COMPLETED is immutable, late FAILED cannot erase success', async () => {
  const { state, transaction } = fake({ ownerUserId: OWNER }, [OWNER]);
  await finalizeWorkerCallback(transaction, done);
  const again = await finalizeWorkerCallback(transaction, done);
  const late = await finalizeWorkerCallback(transaction, { ...done, status: 'FAILED', errorMessage: 'late' });
  assert.equal(state.media.length, 1);
  assert.equal(again.status, 'COMPLETED');
  assert.equal(late.status, 'COMPLETED');
  assert.equal(late.error_message ?? null, null);
});

test('existing output file id still passes checkOutput and must match the stored key (review v1 #5)', async () => {
  const file = { id: 'f1', org_id: ORG, uploaded_by: OWNER, storage_key: done.result.storage_key };
  const withFile = { ...done, outputFileId: 'f1' };
  {
    const { state, transaction } = fake({ ownerUserId: OWNER }, [OWNER]);
    state.files.push(file);
    const job = await finalizeWorkerCallback(transaction, withFile);
    assert.equal(job.status, 'COMPLETED');
  }
  const rejects = async (result: Record<string, unknown>, code: RegExp, files = [file]) => {
    const { state, transaction } = fake({ ownerUserId: OWNER }, [OWNER]);
    state.files.push(...files);
    await assert.rejects(finalizeWorkerCallback(transaction, { ...withFile, result }), code);
    assert.equal(state.job.status, 'PENDING');
  };
  await rejects({}, /storage_key does not match/);
  await rejects({ ...done.result, sha256: undefined }, /sha256 of the output is required/);
  await rejects({ ...done.result, storage_key: 'private/invoices/invoice_I1_other_a1.pdf', file_name: 'invoice_I1_other_a1.pdf' }, /storage_key does not match/);
  await rejects(done.result, /not found in job organization/, [{ ...file, storage_key: 'private/invoices/invoice_I9_j_a1.pdf' }]);
});
