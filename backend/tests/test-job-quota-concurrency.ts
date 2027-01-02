/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Concurrency regression (#977 review): the quota check and the INSERT must be one
 * atomic unit. 20 parallel createReportJob() calls over TWO connection pools (two
 * "replicas") against a real PostgreSQL, with a limit of 3, must admit exactly 3.
 *
 * Needs a disposable PostgreSQL: DATABASE_URL=postgres://user@host:5432/db. The test
 * works only in its own throwaway schema (created and dropped here) on a minimal
 * system_jobs table, so it needs no migrations.
 *   - DATABASE_URL unset locally: prints a SKIP message and exits 0.
 *   - DATABASE_URL unset with CI=true: FAILS, so CI can never pass silently.
 *
 * Run: DATABASE_URL=... npx tsx backend/tests/test-job-quota-concurrency.ts
 */
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';

(process.env as Record<string, string | undefined>).NODE_ENV ??= 'test';
const url = process.env.DATABASE_URL;

async function main() {
  if (!url) {
    if (process.env.CI) {
      console.error('[FAIL] test-job-quota-concurrency: DATABASE_URL is required in CI (postgres service container missing)');
      process.exit(1);
    }
    console.log('[SKIP] test-job-quota-concurrency: DATABASE_URL is not set. It runs in CI against a postgres service container.');
    return;
  }
  const { Pool } = (await import('pg')).default ?? (await import('pg'));
  const { createReportJob } = await import('../services/core-api/src/modules/jobs/jobs.create.ts');

  const schema = `jq_${randomBytes(6).toString('hex')}`;
  const admin = new Pool({ connectionString: url, max: 1 });
  await admin.query(`CREATE SCHEMA ${schema}`);
  await admin.query(`CREATE TABLE ${schema}.system_jobs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(), org_id uuid NOT NULL, job_type text NOT NULL,
    payload jsonb NOT NULL DEFAULT '{}', status text NOT NULL DEFAULT 'PENDING',
    result jsonb, created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    entitlement_source varchar(20), entitlement_order_id uuid, entitlement_returned_at timestamptz)`);
  const replicas = [1, 2].map(() => new Pool({ connectionString: url, max: 10, options: `-c search_path=${schema}` }));
  const txOn = (pool: any) => async (work: any) => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const out = await work((sql: string, params?: unknown[]) => client.query(sql, params));
      await client.query('COMMIT');
      return out;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  };
  const run = (i: number, org: string, user: string) =>
    createReportJob(
      // superAdmin + non-paid type: skips the membership/payment lookups, which need other tables.
      { jobType: 'PDF_REPORT', payload: { n: i }, userId: user, claimedOrgId: org, superAdmin: true },
      { transaction: txOn(replicas[i % 2]), dispatch: async () => true }
    );
  const count = async (org: string) =>
    Number((await admin.query(`SELECT COUNT(*) AS n FROM ${schema}.system_jobs WHERE org_id = $1`, [org])).rows[0].n);

  try {
    // 1. One user, limit 3, 20 parallel requests.
    process.env.JOB_QUOTA_USER_ACTIVE = '3';
    const org1 = randomUUID();
    const user1 = randomUUID();
    const r1 = await Promise.all(Array.from({ length: 20 }, (_, i) => run(i, org1, user1)));
    assert.equal(r1.filter((r) => r.ok).length, 3, 'exactly 3 admitted');
    assert.equal(r1.filter((r) => !r.ok && (r as any).status === 429).length, 17);
    assert.equal(await count(org1), 3, 'exactly 3 rows');
    console.log('[PASS] per-user limit 3, 20 parallel over 2 pools: exactly 3 admitted');

    // 2. Organization cap with 20 different users.
    process.env.JOB_QUOTA_USER_ACTIVE = '100';
    process.env.JOB_QUOTA_ORG_ACTIVE = '5';
    const org2 = randomUUID();
    const r2 = await Promise.all(Array.from({ length: 20 }, (_, i) => run(i, org2, randomUUID())));
    assert.equal(r2.filter((r) => r.ok).length, 5);
    assert.equal(await count(org2), 5);
    console.log('[PASS] org limit 5, 20 parallel users: exactly 5 admitted');

    // 3. A different org is not blocked by the first org's lock or count.
    const org3 = randomUUID();
    assert.equal((await run(0, org3, user1)).ok, true);
    console.log('[PASS] other organization unaffected');
  } finally {
    delete process.env.JOB_QUOTA_USER_ACTIVE;
    delete process.env.JOB_QUOTA_ORG_ACTIVE;
    await Promise.all(replicas.map((p) => p.end()));
    await admin.query(`DROP SCHEMA ${schema} CASCADE`);
    await admin.end();
  }
}

main().then(() => process.exit(0)).catch((err) => { console.error(err); process.exit(1); });
