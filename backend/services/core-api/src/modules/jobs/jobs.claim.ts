/**
 * Worker claim: the worker asks Core for the right to run a job before it renders.
 *
 * One atomic UPDATE takes the claim only while the job is PENDING and has no live
 * lease. It stores a fresh random fencing token, bumps the attempt (which is part
 * of the output object key) and sets the lease. Outcomes:
 *   CLAIMED     run the job, send the token and attempt with the callback.
 *   COMPLETED / FAILED   terminal: skip, render nothing (duplicate or late delivery).
 *   LEASE_HELD  another attempt is running: ask the queue to retry later.
 *   NOT_FOUND   unknown job: nothing to do.
 * A crashed attempt is replaced once its lease expires; the old token is then stale.
 * A worker that fails transiently (upload or callback not delivered) releases its claim,
 * so the queue's next delivery can claim at once instead of waiting out the lease.
 */
import { randomBytes } from 'node:crypto';
import type { DbQueryResult } from '../../core/adapters/db';
import { JOB_LEASE_SECONDS } from '../../core/config/env.jobs';

type Query = (sql: string, params?: unknown[]) => Promise<DbQueryResult>;

export type ClaimOutcome =
  | { state: 'CLAIMED'; claimToken: string; attempt: number; leaseSeconds: number }
  | { state: 'COMPLETED' | 'FAILED' | 'LEASE_HELD' | 'NOT_FOUND' };

export async function claimJob(query: Query, jobId: string, leaseSeconds = JOB_LEASE_SECONDS): Promise<ClaimOutcome> {
  const token = randomBytes(32).toString('hex');
  const claimed = await query(
    `UPDATE system_jobs SET claim_token = $2, attempt = attempt + 1, updated_at = CURRENT_TIMESTAMP,
       lease_expires_at = CURRENT_TIMESTAMP + make_interval(secs => $3::int)
     WHERE id = $1 AND status = 'PENDING' AND (lease_expires_at IS NULL OR lease_expires_at < CURRENT_TIMESTAMP)
     RETURNING attempt`,
    [jobId, token, leaseSeconds]
  );
  if (claimed.rows[0]) return { state: 'CLAIMED', claimToken: token, attempt: Number(claimed.rows[0].attempt), leaseSeconds };
  const current = (await query('SELECT status FROM system_jobs WHERE id = $1', [jobId])).rows[0];
  if (!current) return { state: 'NOT_FOUND' };
  return { state: current.status === 'COMPLETED' || current.status === 'FAILED' ? current.status : 'LEASE_HELD' };
}

/**
 * Gives up a live claim. Only the current holder (token and attempt) of a PENDING job can
 * release it. The token is cleared too, so a late callback of the releasing worker is fenced out.
 * Returns false when nothing matched (claim already replaced, or the job is final).
 */
export async function releaseClaim(query: Query, jobId: string, claimToken: string, attempt: unknown): Promise<boolean> {
  if (!claimToken || !Number.isInteger(attempt)) return false;
  const res = await query(
    `UPDATE system_jobs SET claim_token = NULL, lease_expires_at = NULL, updated_at = CURRENT_TIMESTAMP
     WHERE id = $1 AND status = 'PENDING' AND claim_token = $2 AND attempt = $3 RETURNING id`,
    [jobId, claimToken, attempt]
  );
  return Boolean(res.rows[0]);
}
