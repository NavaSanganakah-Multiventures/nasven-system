/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Reconcile scope against a real PostgreSQL (#978 review): the sweep fails only Cloud Tasks job
 * types whose worker claim expired at least the floor ago, or that were never claimed and untouched for
 * floor + ORPHAN_EXTRA_MINUTES, never a job still waiting in the queue or holding a live lease, and at most 100 rows per call.
 *
 * Needs a disposable PostgreSQL: DATABASE_URL=postgres://user@host:5432/db. Works only in its
 * own throwaway schema on a minimal system_jobs table, so it needs no migrations and does not depend on
 * their order in CI. The table carries the P0b columns that returnReportUnit reads (entitlement_*), and
 * the schema is pinned as the search_path of every pool connection, so a connection the pool opens later
 * sees the same table (a TEMP table or a session-level SET would not survive that).
 *   - DATABASE_URL unset locally: prints a SKIP message and exits 0.
 *   - DATABASE_URL unset with CI=true: FAILS, so CI can never pass silently.
 *
 * Run: DATABASE_URL=... npx tsx backend/tests/test-job-reconcile-scope.ts
 */
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';

(process.env as Record<string, string | undefined>).NODE_ENV ??= 'test';
const url = process.env.DATABASE_URL;

async function main() {
  if (!url) {
    if (process.env.CI) {
      console.error('[FAIL] test-job-reconcile-scope: DATABASE_URL is required in CI (postgres service container missing)');
      process.exit(1);
    }
    console.log('[SKIP] test-job-reconcile-scope: DATABASE_URL is not set. It runs in CI against a postgres service container.');
    return;
  }
  const { Pool } = (await import('pg')).default ?? (await import('pg'));
  const { failStalePendingJobs, RECONCILE_BATCH_LIMIT } = await import('../services/core-api/src/modules/jobs/jobs.reconcile.ts');

  const schema = `jr_${randomBytes(6).toString('hex')}`;
  const pool = new Pool({ connectionString: url, max: 1, options: `-c search_path=${schema}` });
  try {
    await pool.query(`CREATE SCHEMA ${schema}`);
    await pool.query(`CREATE TABLE system_jobs (
      id uuid PRIMARY KEY, org_id uuid NOT NULL, job_type text NOT NULL, status text NOT NULL DEFAULT 'PENDING',
      error_message text, claim_token text, lease_expires_at timestamptz, attempt int NOT NULL DEFAULT 0,
      entitlement_source varchar(20), entitlement_order_id uuid, entitlement_returned_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP)`);
    const orgA = randomUUID();
    const orgB = randomUUID();
    const add = async (org: string, type: string, claimed: boolean, leaseAgoMin: number | null, createdAgoMin = 30) => {
      const id = randomUUID();
      await pool.query(
        `INSERT INTO system_jobs (id, org_id, job_type, claim_token, lease_expires_at, attempt, created_at, updated_at)
         VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP - make_interval(mins => $5::int), 1, CURRENT_TIMESTAMP - make_interval(mins => $6::int),
                 CURRENT_TIMESTAMP - make_interval(mins => $6::int))`,
        [id, org, type, claimed ? 'tok-' + id : null, leaseAgoMin ?? 0, createdAgoMin]
      );
      if (leaseAgoMin === null) await pool.query('UPDATE system_jobs SET lease_expires_at = NULL WHERE id = $1', [id]);
      return id;
    };
    const status = async (id: string) => (await pool.query('SELECT status, claim_token FROM system_jobs WHERE id = $1', [id])).rows[0];
    const q = (sql: string, params?: unknown[]) => pool.query(sql, params) as any;

    const queued = await add(orgA, 'PDF_REPORT', false, null, 150);       // never claimed, 150 min old: still in the queue or retrying
    const orphan = await add(orgA, 'PDF_REPORT', false, null, 240);       // never claimed, 240 min old (floor 60 + 120 + margin): its task is gone
    const orphanReleased = await add(orgB, 'ASTROLOGY_REPORT', false, null, 240); // claim released long ago, no retry came
    const orphanUnsafe = await add(orgA, 'BULK_IMPORT', false, null, 240);  // not a Cloud Tasks type, never swept
    const live = await add(orgA, 'PDF_REPORT', true, -5);                  // lease ends in 5 minutes
    const recent = await add(orgA, 'PDF_REPORT', true, 30);                // lease ended 30 min ago: retry chain may be running
    const stale = await add(orgA, 'PDF_REPORT', true, 90);                 // lease ended 90 min ago
    const staleOtherOrg = await add(orgB, 'ASTROLOGY_DEEP_REPORT', true, 90);
    const unsafeType = await add(orgA, 'BULK_IMPORT', true, 90);           // not dispatched through Cloud Tasks
    const unknownType = await add(orgA, 'SOMETHING_ELSE', true, 90);

    const failed = await failStalePendingJobs(q, 60);
    assert.deepEqual(new Set(failed), new Set([stale, staleOtherOrg, orphan, orphanReleased]), 'only expired claims and long-orphaned Cloud Tasks jobs are failed');
    for (const id of [queued, live, recent, unsafeType, unknownType, orphanUnsafe]) assert.equal((await status(id)).status, 'PENDING', 'untouched job stays PENDING');
    const done = await status(stale);
    assert.equal(done.status, 'FAILED');
    assert.equal(done.claim_token, null, 'fencing token is cleared so a late callback is rejected');

    for (let i = 0; i < RECONCILE_BATCH_LIMIT + 50; i++) await add(orgA, 'PDF_INVOICE', true, 120);
    const first = await failStalePendingJobs(q, 60);
    assert.equal(first.length, RECONCILE_BATCH_LIMIT, 'one call fails at most 100 rows');
    const second = await failStalePendingJobs(q, 60);
    assert.equal(second.length, 50, 'the next call continues with the rest');
    console.log('[PASS] reconcile scope: queue-waiting and live-lease jobs untouched, other types untouched, batch capped at 100');
  } finally {
    await pool.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`).catch(() => undefined);
    await pool.end();
  }
}

main().catch((err) => { console.error('[FAIL] test-job-reconcile-scope', err); process.exit(1); });
