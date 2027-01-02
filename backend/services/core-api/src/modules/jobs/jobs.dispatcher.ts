/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Heavy-worker dispatch with bounded retries
 *
 * The request path should not wait for the job to finish, but it must wait for
 * the worker to accept it: a single fire-and-forget fetch leaves `system_jobs`
 * stuck in PENDING forever when the worker is still starting (common on Cloud
 * Run) or briefly unreachable.
 *
 * This helper retries a few times, then marks the row FAILED with the reason
 * instead of leaving it pending. The caller awaits the worker's acceptance, so
 * the behaviour is reliable on the VPS and on Cloud Run (where CPU is throttled
 * after the response). Nothing here is runtime-specific (Rule 18).
 *
 * JOB_DISPATCH_MODE selects the transport. 'direct' (default, VPS) posts to the
 * worker. 'cloud-tasks' enqueues a Cloud Task named job-<jobId> that the queue
 * delivers to the worker's synchronous /internal/jobs/run endpoint.
 */

import { env } from '../../core/config/env';
import { getDispatchMode } from '../../core/config/env.jobs';
import { enqueueCloudTask } from './jobs.cloudtasks';
import { jobsTransaction } from './jobs.tx';
import { returnReportUnit } from '../payments/entitlement.units';

export interface WorkerJob {
  jobId: string;
  orgId: string;
  jobType: string;
  payload: Record<string, unknown>;
}

/** Delay before each attempt. The first attempt is immediate. */
const RETRY_DELAYS_MS = [0, 500, 1500];
const DISPATCH_TIMEOUT_MS = 10_000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function attemptDispatch(job: WorkerJob): Promise<boolean> {
  try {
    const res = await fetch(`${env.PYTHON_WORKER_URL}/internal/jobs/dispatch`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Internal-Secret': env.INTERNAL_WORKER_SECRET,
      },
      body: JSON.stringify(job),
      signal: AbortSignal.timeout(DISPATCH_TIMEOUT_MS),
    });
    if (res.ok) return true;
    console.warn(`[JOBS] worker rejected job ${job.jobId}: HTTP ${res.status}`);
  } catch (err: any) {
    console.warn(`[JOBS] worker dispatch error for ${job.jobId}: ${err?.message || err}`);
  }
  return false;
}

async function markDispatchFailed(jobId: string, reason: string): Promise<void> {
  try {
    // The FAILED write and the unit return commit together (returned once, see entitlement.units.ts).
    await jobsTransaction(async q => {
      const failed = await q(
        `UPDATE system_jobs
            SET status = 'FAILED',
                error_message = $2,
                updated_at = CURRENT_TIMESTAMP
          WHERE id = $1 AND status = 'PENDING'
          RETURNING id`,
        [jobId, reason]
      );
      if (failed.rows[0]) await returnReportUnit(q, jobId);
    });
  } catch (err: any) {
    console.warn(`[JOBS] could not mark job ${jobId} FAILED: ${err?.message || err}`);
  }
}

/**
 * Dispatch one job to the heavy worker. Never throws.
 *
 * Returns true once the worker accepts the job and false after the retries are
 * exhausted (the row is then marked FAILED). Callers should await this before
 * answering the client: on Cloud Run the CPU is throttled after the response,
 * so a background retry started after the response is not reliable.
 */
export async function dispatchJobToWorker(job: WorkerJob): Promise<boolean> {
  const cloudTasks = getDispatchMode() === 'cloud-tasks';
  const attempt = cloudTasks ? enqueueCloudTask : attemptDispatch;
  for (const delay of RETRY_DELAYS_MS) {
    if (delay > 0) await sleep(delay);
    if (await attempt(job)) return true;
  }
  await markDispatchFailed(
    job.jobId,
    cloudTasks ? 'Job queue unavailable after retries' : 'Heavy worker unreachable after retries'
  );
  return false;
}
