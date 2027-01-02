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
 *  - the UPDATE re-checks the token it selected, so a claim taken in between is left alone,
 *  - at most RECONCILE_BATCH_LIMIT rows per call (the next tick continues).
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

export async function failStalePendingJobs(query: Query, minutes: number): Promise<string[]> {
  const res = await query(
    `WITH stale AS (
       SELECT id, claim_token FROM system_jobs
       WHERE status = 'PENDING' AND job_type = ANY($2::text[])
         AND ((claim_token IS NOT NULL AND lease_expires_at < CURRENT_TIMESTAMP - make_interval(mins => $1::int))
           OR (claim_token IS NULL AND updated_at < CURRENT_TIMESTAMP - make_interval(mins => $1::int + $3::int)))
       ORDER BY COALESCE(lease_expires_at, updated_at) LIMIT ${RECONCILE_BATCH_LIMIT} FOR UPDATE SKIP LOCKED)
     UPDATE system_jobs j SET status = 'FAILED', error_message = 'Job did not complete (no worker callback)',
       claim_token = NULL, lease_expires_at = NULL, attempt = j.attempt + 1, updated_at = CURRENT_TIMESTAMP
     FROM stale WHERE j.id = stale.id AND j.claim_token IS NOT DISTINCT FROM stale.claim_token AND j.status = 'PENDING'
     RETURNING j.id`,
    [minutes, RECONCILE_JOB_TYPES, ORPHAN_EXTRA_MINUTES]
  );
  return res.rows.map((r: { id: string }) => r.id);
}

/**
 * POST /api/v1/jobs/internal/reconcile, guarded by reconcileAuthMiddleware and schedulerBodyGuard in
 * jobs.routes.ts (Google OIDC with SCHEDULER_AUTH=oidc, JOB_RECONCILE_SECRET with explicit secret mode).
 */
export async function reconcileStaleJobs(c: Context) {
  try {
    const body: Record<string, unknown> = await c.req.json<Record<string, unknown>>().catch(() => ({}));
    const ids = await failStalePendingJobs((sql, params) => db.query(sql, params), staleMinutes(body?.olderThanMinutes));
    logger.info('jobs.reconcile_swept', { failed: ids.length, capped: ids.length === RECONCILE_BATCH_LIMIT, types: RECONCILE_JOB_TYPES.length });
    return c.json({ success: true, failed: ids.length, jobIds: ids });
  } catch (err: any) {
    console.error('[JOBS] reconcile failed:', err?.message);
    return c.json({ success: false, error: { code: 'RECONCILE_FAILED', message: 'Failed to reconcile jobs' } }, 500);
  }
}
