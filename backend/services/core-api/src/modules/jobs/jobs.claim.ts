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
