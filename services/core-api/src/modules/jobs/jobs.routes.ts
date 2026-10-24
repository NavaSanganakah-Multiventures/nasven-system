/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Jobs Router
 */

import { Hono } from 'hono';
import { JobsController } from './jobs.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';

export const jobsRouter = new Hono();

// Client job trigger and status checks
jobsRouter.post('/dispatch', authMiddleware, JobsController.dispatchJob);
jobsRouter.get('/:job_id', authMiddleware, JobsController.getJobStatus);

// Internal webhook callback from Python Heavy Worker
jobsRouter.post('/internal/callback', JobsController.workerCallback);
