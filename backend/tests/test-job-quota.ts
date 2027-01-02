/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Offline test: per-user and per-organization job quota (jobs.quota.ts). No database.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { checkJobQuota, QUOTA_JOB_TYPES } from '../services/core-api/src/modules/jobs/jobs.quota';
import { getJobQuotaConfig } from '../services/core-api/src/core/config/env.jobs';

const CFG = { userActive: 3, orgActive: 10, userPerHour: 20, orgPerHour: 100 };
const counts = (o: Partial<Record<'user_active' | 'org_active' | 'user_hour' | 'org_hour', number>>) =>
  (async () => ({ rows: [{ user_active: 0, org_active: 0, user_hour: 0, org_hour: 0, ...o }], rowCount: 1, command: 'SELECT' })) as any;

test('under every limit: allowed', async () => {
  assert.equal(await checkJobQuota(counts({ user_active: 2, org_active: 9, user_hour: 19, org_hour: 99 }), 'o', 'u', 'PDF_REPORT', CFG), null);
});

test('each limit returns 429 with a clear message', async () => {
  for (const [key, re] of [
    ['user_active', /in progress/],
    ['org_active', /organization has too many/],
    ['user_hour', /Hourly report limit/],
    ['org_hour', /organization reached its hourly/],
  ] as const) {
    const err = await checkJobQuota(counts({ [key]: 1000 }), 'o', 'u', 'ASTROLOGY_REPORT', CFG);
    assert.equal(err?.status, 429, key);
    assert.equal(err?.code, 'JOB_QUOTA_EXCEEDED');
    assert.match(err!.message, re, key);
  }
});

test('the limit is the count itself (at the limit is blocked, one below is allowed)', async () => {
  assert.equal((await checkJobQuota(counts({ user_active: 3 }), 'o', 'u', 'PDF_REPORT', CFG))?.status, 429);
  assert.equal(await checkJobQuota(counts({ user_active: 2 }), 'o', 'u', 'PDF_REPORT', CFG), null);
});

test('privileged job types are not counted (they have an OWNER/ADMIN gate)', async () => {
  for (const t of ['PDF_INVOICE', 'BULK_IMPORT', 'OCR_EXTRACT']) {
    assert.equal(await checkJobQuota(counts({ user_active: 1000 }), 'o', 'u', t, CFG), null);
  }
  assert.deepEqual(QUOTA_JOB_TYPES, ['PDF_REPORT', 'ASTROLOGY_REPORT', 'ASTROLOGY_DEEP_REPORT']);
});

test('the query is scoped to the org, the caller and the last hour, with bound parameters', async () => {
  let seen: { sql: string; params: unknown[] } | null = null;
  await checkJobQuota(async (sql, params = []) => { seen = { sql, params }; return { rows: [{}], rowCount: 1, command: 'SELECT' } as any; }, 'org-1', 'user-1', 'PDF_REPORT', CFG);
  assert.match(seen!.sql, /org_id = \$1/);
  assert.match(seen!.sql, /ownerUserId' = \$2/);
  assert.match(seen!.sql, /INTERVAL '1 hour'/);
  assert.deepEqual(seen!.params, ['org-1', 'user-1', QUOTA_JOB_TYPES]);
});

test('without a caller id only the organization limits apply', async () => {
  assert.equal(await checkJobQuota(counts({ user_active: 1000, user_hour: 1000 }), 'o', null, 'PDF_REPORT', CFG), null);
  assert.equal((await checkJobQuota(counts({ org_active: 10 }), 'o', null, 'PDF_REPORT', CFG))?.status, 429);
});

test('environment overrides are validated and fall back to safe defaults', () => {
  for (const k of ['JOB_QUOTA_USER_ACTIVE', 'JOB_QUOTA_ORG_ACTIVE', 'JOB_QUOTA_USER_PER_HOUR', 'JOB_QUOTA_ORG_PER_HOUR']) delete process.env[k];
  assert.deepEqual(getJobQuotaConfig(), CFG);
  process.env.JOB_QUOTA_USER_ACTIVE = '5';
  process.env.JOB_QUOTA_ORG_ACTIVE = '0';
  process.env.JOB_QUOTA_USER_PER_HOUR = 'abc';
  process.env.JOB_QUOTA_ORG_PER_HOUR = '-4';
  assert.deepEqual(getJobQuotaConfig(), { ...CFG, userActive: 5 });
  for (const k of ['JOB_QUOTA_USER_ACTIVE', 'JOB_QUOTA_ORG_ACTIVE', 'JOB_QUOTA_USER_PER_HOUR', 'JOB_QUOTA_ORG_PER_HOUR']) delete process.env[k];
});

test('POST /jobs/dispatch answers 429 and inserts nothing when over quota', async () => {
  const { db } = await import('../services/core-api/src/core/db/pool');
  const { JobsController } = await import('../services/core-api/src/modules/jobs/jobs.controller');
  const sqls: string[] = [];
  const original = db.query;
  const originalTx = db.transaction;
  (db as any).query = async (sql: string) => {
    sqls.push(sql);
    if (/FROM system_jobs/.test(sql)) return { rows: [{ user_active: 3, org_active: 3, user_hour: 3, org_hour: 3 }], rowCount: 1 };
    return { rows: [{ id: 'new-job' }], rowCount: 1 };
  };
  // Without NODE_ENV=test (the heavy-worker offline CI job) the pool is not in mock
  // mode, so createReportJob opens a real transaction. Route it to the fake query.
  (db as any).transaction = async (work: any) => work((sql: string, p?: unknown[]) => (db as any).query(sql, p));
  try {
    const ctx: any = {
      get: (k: string) => (k === 'user' ? { userId: 'u1', orgId: 'o1', role: 'MEMBER' } : undefined),
      req: { json: async () => ({ jobType: 'PDF_REPORT', payload: {} }) },
      json: (body: unknown, status = 200) => ({ body, status }),
    };
    const res: any = await JobsController.dispatchJob(ctx);
    assert.equal(res.status, 429);
    assert.equal(res.body.error.code, 'JOB_QUOTA_EXCEEDED');
    assert.ok(!sqls.some((s) => /INSERT INTO system_jobs/.test(s)), 'no job row is created');
  } finally {
    (db as any).query = original;
    (db as any).transaction = originalTx;
  }
});
