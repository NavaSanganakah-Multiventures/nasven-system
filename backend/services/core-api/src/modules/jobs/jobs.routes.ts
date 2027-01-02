/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Jobs Router
 */

import { Hono } from 'hono';
import { JobsController } from './jobs.controller';
import { workerClaim, workerRelease } from './jobs.internal';
import { reconcileStaleJobs } from './jobs.reconcile';
import { createSchedulerAuth, schedulerBodyGuard } from '../../middlewares/scheduler-auth.middleware';
import { getReconcileSecret } from '../../core/config/env.jobs';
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
// Secret mode (explicit SCHEDULER_AUTH=secret, VPS only): only JOB_RECONCILE_SECRET. An empty value never matches,
// and INTERNAL_WORKER_SECRET (held by the worker) is never accepted here. OIDC mode ignores secrets.
export const reconcileAuthMiddleware = createSchedulerAuth(getReconcileSecret);
jobsRouter.post('/internal/reconcile', reconcileAuthMiddleware, schedulerBodyGuard, reconcileStaleJobs);
