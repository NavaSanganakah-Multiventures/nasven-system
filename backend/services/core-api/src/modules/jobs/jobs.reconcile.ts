/**
 * Reconciler for jobs whose Cloud Tasks attempts ran out without any worker
 * callback (crash, OOM, 5xx on every attempt). Such rows stay PENDING forever
 * otherwise. A late success is rejected: the sweep clears the fencing token (see jobs.callback.ts).
 */
import type { Context } from 'hono';
import { db } from '../../core/db/pool';
import type { DbQueryResult } from '../../core/adapters/db';
import { getReconcileMinMinutes } from '../../core/config/env.jobs';

type Query = (sql: string, params?: unknown[]) => Promise<DbQueryResult>;

/**
 * A job stays PENDING from insert until the worker callback, so a job waiting in
 * the Cloud Tasks queue is indistinguishable from a lost one by status alone.
 * The age floor therefore has to cover queue wait plus the slowest retry chain:
 *   retry chain  = 3 attempts x 300 s dispatch deadline + backoff 10 s + 20 s = 15.5 min
 *   queue wait   = ceil(jobs ahead / 2 concurrent dispatches) x job duration
 * Jobs normally take seconds, but a queue of about 8 jobs that all exhaust their
 * retries already waits 1 hour. The floor defaults to 60 minutes, the same bound
 * jobs.quota.ts uses to call a PENDING row stuck, and is tunable with
 * JOB_RECONCILE_MIN_MINUTES (20 to 1440). Callers may ask for an older sweep, never a younger one.
 */
export function staleMinutes(raw: unknown, floor: number = getReconcileMinMinutes()): number {
  const n = Number(raw);
  if (raw === undefined || raw === null || raw === '' || !Number.isFinite(n)) return floor;
  return Math.min(Math.max(Math.floor(n), floor), 24 * 60);
}

export async function failStalePendingJobs(query: Query, minutes: number): Promise<string[]> {
  const res = await query(
    // Clearing the token and bumping the attempt fences out any worker still running: its late callback is rejected.
    `UPDATE system_jobs SET status = 'FAILED', error_message = 'Job did not complete (no worker callback)',
       claim_token = NULL, lease_expires_at = NULL, attempt = attempt + 1, updated_at = CURRENT_TIMESTAMP
     WHERE status = 'PENDING' AND created_at < CURRENT_TIMESTAMP - make_interval(mins => $1::int)
       AND (lease_expires_at IS NULL OR lease_expires_at < CURRENT_TIMESTAMP)
     RETURNING id`,
    [minutes]
  );
  return res.rows.map((r: { id: string }) => r.id);
}

/**
 * POST /api/v1/jobs/internal/reconcile, guarded by reconcileAuthMiddleware in jobs.routes.ts
 * (Google OIDC when SCHEDULER_AUTH=oidc, otherwise JOB_RECONCILE_SECRET or, if unset, the worker secret).
 */
export async function reconcileStaleJobs(c: Context) {
  try {
    const body: Record<string, unknown> = await c.req.json<Record<string, unknown>>().catch(() => ({}));
    const ids = await failStalePendingJobs((sql, params) => db.query(sql, params), staleMinutes(body?.olderThanMinutes));
    console.info(`[JOBS] reconcile failed ${ids.length} stale job(s) older than the sweep threshold`);
    return c.json({ success: true, failed: ids.length, jobIds: ids });
  } catch (err: any) {
    console.error('[JOBS] reconcile failed:', err?.message);
    return c.json({ success: false, error: { code: 'RECONCILE_FAILED', message: 'Failed to reconcile jobs' } }, 500);
  }
}
