/**
 * Reconciler for jobs whose Cloud Tasks attempts ran out without any worker
 * callback (crash, OOM, 5xx on every attempt). Such rows stay PENDING forever
 * otherwise. A late success is rejected: the sweep clears the fencing token (see jobs.callback.ts).
 */
import type { Context } from 'hono';
import { db } from '../../core/db/pool';
import { env } from '../../core/config/env';
import { getDispatchMode, getReconcileSecret } from '../../core/config/env.jobs';
import { CryptoEngine } from '../../core/security/crypto';
import type { DbQueryResult } from '../../core/adapters/db';

type Query = (sql: string, params?: unknown[]) => Promise<DbQueryResult>;

export const STALE_MINUTES_DEFAULT = 30;
/**
 * Never sweep younger jobs. The slowest retry chain is 3 attempts x 300 s
 * dispatch deadline plus backoff (about 15.5 minutes), so the floor stays above it.
 */
export const STALE_MINUTES_MIN = 20;

export function staleMinutes(raw: unknown): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return STALE_MINUTES_DEFAULT;
  return Math.min(Math.max(Math.floor(n), STALE_MINUTES_MIN), 24 * 60);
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
 * POST /api/v1/jobs/internal/reconcile, guarded by X-Internal-Secret (for a scheduler or an operator).
 * With JOB_RECONCILE_SECRET set, only that secret is accepted, so the worker's own
 * secret (which the worker holds) can no longer sweep jobs across organizations.
 * With Cloud Tasks dispatch the dedicated secret is required: without it the
 * endpoint refuses everyone instead of falling back to the worker's secret.
 */
export async function reconcileStaleJobs(c: Context) {
  const dedicated = getReconcileSecret();
  if (!dedicated && getDispatchMode() === 'cloud-tasks') {
    console.error('[JOBS] reconcile disabled: JOB_RECONCILE_SECRET is required with JOB_DISPATCH_MODE=cloud-tasks');
    return c.json({ success: false, error: 'Unauthorized internal call' }, 403);
  }
  const expected = dedicated || env.INTERNAL_WORKER_SECRET;
  if (!CryptoEngine.safeSecretEqual(c.req.header('X-Internal-Secret'), expected)) {
    console.warn('[JOBS] reconcile rejected: bad secret');
    return c.json({ success: false, error: 'Unauthorized internal call' }, 403);
  }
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
