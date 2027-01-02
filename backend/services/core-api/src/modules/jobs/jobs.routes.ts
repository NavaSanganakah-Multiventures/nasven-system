/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Jobs Router
 */

import { Hono } from 'hono';
import { JobsController } from './jobs.controller';
import { workerClaim, workerRelease } from './jobs.internal';
import { reconcileStaleJobs } from './jobs.reconcile';
import { createSchedulerAuth } from '../../middlewares/scheduler-auth.middleware';
import { env } from '../../core/config/env';
import { getDispatchMode, getReconcileSecret } from '../../core/config/env.jobs';
import { authMiddleware } from '../../middlewares/auth.middleware';

export const jobsRouter = new Hono();

// Client job trigger and status checks
jobsRouter.get('/', authMiddleware, JobsController.listJobs);
jobsRouter.post('/dispatch', authMiddleware, JobsController.dispatchJob);
jobsRouter.get('/:job_id', authMiddleware, JobsController.getJobStatus);

// Internal webhook callback from Python Heavy Worker
jobsRouter.post('/internal/callback', JobsController.workerCallback);
jobsRouter.post('/internal/claim', c => workerClaim(c));
jobsRouter.post('/internal/release', c => workerRelease(c));
// A dedicated JOB_RECONCILE_SECRET (when set) replaces the worker's own secret in secret mode.
// With JOB_DISPATCH_MODE=cloud-tasks the dedicated secret is required: no fallback to the worker secret.
export const reconcileAuthMiddleware = createSchedulerAuth(() => {
  const dedicated = getReconcileSecret();
  if (dedicated) return dedicated;
  if (getDispatchMode() === 'cloud-tasks') {
    console.error('[JOBS] reconcile disabled: JOB_RECONCILE_SECRET is required with JOB_DISPATCH_MODE=cloud-tasks');
    return '';
  }
  return env.INTERNAL_WORKER_SECRET;
});
jobsRouter.post('/internal/reconcile', reconcileAuthMiddleware, reconcileStaleJobs);
