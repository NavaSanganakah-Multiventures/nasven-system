/**
 * Reconciler for jobs whose Cloud Tasks attempts ran out without any worker
 * callback (crash, OOM, 5xx on every attempt). Such rows stay PENDING forever
 * otherwise. A late success can still overwrite FAILED (see jobs.callback.ts).
 */
import type { Context } from 'hono';
import { db } from '../../core/db/pool';
import { env } from '../../core/config/env';
import { CryptoEngine } from '../../core/security/crypto';
import type { DbQueryResult } from '../../core/adapters/db';

type Query = (sql: string, params?: unknown[]) => Promise<DbQueryResult>;

export const STALE_MINUTES_DEFAULT = 30;
/** Worker timeout is 300 s and the queue retries for a few minutes; never sweep younger jobs. */
export const STALE_MINUTES_MIN = 15;

export function staleMinutes(raw: unknown): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return STALE_MINUTES_DEFAULT;
  return Math.min(Math.max(Math.floor(n), STALE_MINUTES_MIN), 24 * 60);
}

export async function failStalePendingJobs(query: Query, minutes: number): Promise<string[]> {
  const res = await query(
    `UPDATE system_jobs SET status = 'FAILED', error_message = 'Job did not complete (no worker callback)',
       updated_at = CURRENT_TIMESTAMP
     WHERE status = 'PENDING' AND created_at < CURRENT_TIMESTAMP - make_interval(mins => $1::int)
     RETURNING id`,
    [minutes]
  );
  return res.rows.map((r: { id: string }) => r.id);
}

/** POST /api/v1/jobs/internal/reconcile, guarded by X-Internal-Secret (for a scheduler or an operator). */
export async function reconcileStaleJobs(c: Context) {
  if (!CryptoEngine.safeSecretEqual(c.req.header('X-Internal-Secret'), env.INTERNAL_WORKER_SECRET)) {
    return c.json({ success: false, error: 'Unauthorized internal call' }, 403);
  }
  try {
    const body: Record<string, unknown> = await c.req.json<Record<string, unknown>>().catch(() => ({}));
    const ids = await failStalePendingJobs((sql, params) => db.query(sql, params), staleMinutes(body?.olderThanMinutes));
    return c.json({ success: true, failed: ids.length, jobIds: ids });
  } catch (err: any) {
    console.error('[JOBS] reconcile failed:', err?.message);
    return c.json({ success: false, error: { code: 'RECONCILE_FAILED', message: 'Failed to reconcile jobs' } }, 500);
  }
}
