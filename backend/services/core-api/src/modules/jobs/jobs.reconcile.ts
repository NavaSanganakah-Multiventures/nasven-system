/**
 * Reconciler for Cloud Tasks jobs that a worker claimed and then abandoned (crash, OOM):
 * the claim lease (jobs.claim.ts) ran out and no callback came. Such rows stay PENDING forever.
 *
 * Scope is deliberately narrow:
 *  - only job types dispatched through Cloud Tasks (never BULK_IMPORT, OCR_EXTRACT, or unknown types),
 *  - rows that hold a fencing token whose lease expired at least the floor ago,
 *  - rows with no token (never claimed, or the claim was released) only when they were last touched at
 *    least the floor plus ORPHAN_EXTRA_MINUTES ago. Such a row either waits in the queue or its task retries,
 *    and both end within the retry chain below, so older than 3 hours (default) means the task is gone
 *    (retries spent on a worker or OIDC fault, or a crash between the commit and the dispatch). Without this
 *    sweep it would count as active quota forever. A job that really waited longer (paused queue) is failed
 *    and a late delivery cannot claim it, because claiming needs status PENDING,
 *  - the UPDATE re-checks the token it selected and the whole predicate, so a claim taken in between is left alone,
 *  - at most RECONCILE_BATCH_LIMIT rows failed per call (the next tick continues).
 * Every job is failed in its OWN short transaction together with the return of its report unit
 * (returnReportUnit), see failStalePendingJobs.
 * A failed row has its token cleared, so a late callback from the old worker is rejected.
 * The floor counts from lease expiry (claimed rows) or the last update (orphans), not from creation.
 * The slowest Cloud Tasks retry chain is
 * 3 attempts x 300 s + backoff = 15.5 min and the queue may hold other jobs ahead, so 60 minutes
 * after the lease ended no delivery can still be pending. JOB_RECONCILE_MIN_MINUTES (20 to 1440) tunes it.
 * Callers may ask for an older sweep, never a younger one.
 */
import type { Context } from 'hono';
import { db } from '../../core/db/pool';
import type { DbQueryResult } from '../../core/adapters/db';
import { getReconcileMinMinutes } from '../../core/config/env.jobs';
import { logger } from '../../core/observability/logger';
import { ALLOWED_JOB_TYPES, QUEUE_UNSAFE_JOB_TYPES } from './jobs.policy';
import { jobsTransaction } from './jobs.tx';
import { returnReportUnit } from '../payments/entitlement.units';

type Query = (sql: string, params?: unknown[]) => Promise<DbQueryResult>;

export const RECONCILE_BATCH_LIMIT = 100;
/** Extra minutes, on top of the floor, before a row with no claim token is treated as an orphan. */
export const ORPHAN_EXTRA_MINUTES = 120;
/** Types a worker runs from the Cloud Tasks queue: the allowed generic types minus the queue-unsafe ones, plus the paid report types. */
export const RECONCILE_JOB_TYPES = [
  ...[...ALLOWED_JOB_TYPES].filter((t) => !QUEUE_UNSAFE_JOB_TYPES.has(t)),
  'ASTROLOGY_REPORT',
  'ASTROLOGY_DEEP_REPORT',
];

export function staleMinutes(raw: unknown, floor: number = getReconcileMinMinutes()): number {
  const n = Number(raw);
  if (raw === undefined || raw === null || raw === '' || !Number.isFinite(n)) return floor;
  return Math.min(Math.max(Math.floor(n), floor), 24 * 60);
}

/** Batches read per call. Jobs tried in this call are excluded from later batches (see failStalePendingJobs). */
export const SWEEP_BATCHES_MAX = 5;

/** $1 floor minutes, $2 Cloud Tasks job types, $3 extra orphan minutes. */
const STALE_WHERE = `status = 'PENDING' AND job_type = ANY($2::text[])
         AND ((claim_token IS NOT NULL AND lease_expires_at < CURRENT_TIMESTAMP - make_interval(mins => $1::int))
           OR (claim_token IS NULL AND updated_at < CURRENT_TIMESTAMP - make_interval(mins => $1::int + $3::int)))`;

type Transaction = <T>(work: (q: Query) => Promise<T>) => Promise<T>;

/**
 * Fails stale PENDING jobs and gives each job's report unit back. Every job has its
 * OWN short transaction (`transaction`, default: run inline on `query`): it holds
 * one job row and then that job's one payment row, never several payment rows at
 * once, so the sweep cannot form a lock cycle with consumeReportUnit's multi-row
 * lock. A job that errors is logged and left PENDING for the next sweep; it does
 * not roll back the others. Every job tried in this call is excluded from the later
 * batches, so jobs that keep failing cannot starve newer stale jobs behind them.
 * At most RECONCILE_BATCH_LIMIT jobs are failed per call.
 */
export async function failStalePendingJobs(
  query: Query,
  minutes: number,
  transaction: Transaction = work => work(query),
  batchMax: number = RECONCILE_BATCH_LIMIT
): Promise<string[]> {
  const failed: string[] = [];
  const tried: string[] = [];
  const size = Math.max(1, Math.floor(batchMax));
  for (let batch = 0; batch < SWEEP_BATCHES_MAX && failed.length < RECONCILE_BATCH_LIMIT; batch++) {
    const stale = await query(
      `SELECT id, claim_token FROM system_jobs WHERE ${STALE_WHERE} AND id::text <> ALL($4::text[])
       ORDER BY COALESCE(lease_expires_at, updated_at) ASC, id ASC LIMIT ${Math.min(size, RECONCILE_BATCH_LIMIT - failed.length)}`,
      [minutes, RECONCILE_JOB_TYPES, ORPHAN_EXTRA_MINUTES, [...tried]]
    );
    const rows = stale.rows as Array<{ id: string; claim_token: string | null }>;
    tried.push(...rows.map(r => r.id));
    await sweepBatch(rows, minutes, transaction, failed);
    if (rows.length < size) break;
  }
  return failed;
}

async function sweepBatch(
  rows: Array<{ id: string; claim_token: string | null }>,
  minutes: number,
  transaction: Transaction,
  failed: string[]
): Promise<void> {
  for (const { id, claim_token: token } of rows) {
    try {
      const done = await transaction(async q => {
        // Fencing: the token selected above and the whole predicate are re-checked, so a claim taken since
        // the SELECT is left alone. Clearing the token and bumping the attempt rejects a late callback.
        const res = await q(
          `UPDATE system_jobs SET status = 'FAILED', error_message = 'Job did not complete (no worker callback)',
             claim_token = NULL, lease_expires_at = NULL, attempt = attempt + 1, updated_at = CURRENT_TIMESTAMP
           WHERE id = $4 AND claim_token IS NOT DISTINCT FROM $5 AND ${STALE_WHERE}
           RETURNING id`,
          [minutes, RECONCILE_JOB_TYPES, ORPHAN_EXTRA_MINUTES, id, token ?? null]
        );
        if (!res.rows[0]) return false;
        // Same transaction as FAILED: the unit comes back exactly once, or not at all on rollback.
        await returnReportUnit(q, id);
        return true;
      });
      if (done) failed.push(id);
    } catch (err: any) {
      console.warn(`[JOBS] reconcile could not fail job ${id}: ${err?.message || err}`);
    }
  }
}

/**
 * POST /api/v1/jobs/internal/reconcile, guarded by reconcileAuthMiddleware and schedulerBodyGuard in
 * jobs.routes.ts (Google OIDC with SCHEDULER_AUTH=oidc, JOB_RECONCILE_SECRET with explicit secret mode).
 */
export async function reconcileStaleJobs(c: Context) {
  try {
    const body: Record<string, unknown> = await c.req.json<Record<string, unknown>>().catch(() => ({}));
    const ids = await failStalePendingJobs(
      (sql, params) => db.query(sql, params),
      staleMinutes(body?.olderThanMinutes),
      jobsTransaction
    );
    logger.info('jobs.reconcile_swept', { failed: ids.length, capped: ids.length === RECONCILE_BATCH_LIMIT, types: RECONCILE_JOB_TYPES.length });
    return c.json({ success: true, failed: ids.length, jobIds: ids });
  } catch (err: any) {
    console.error('[JOBS] reconcile failed:', err?.message);
    return c.json({ success: false, error: { code: 'RECONCILE_FAILED', message: 'Failed to reconcile jobs' } }, 500);
  }
}
