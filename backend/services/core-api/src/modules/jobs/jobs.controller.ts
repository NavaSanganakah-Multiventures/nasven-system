/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Jobs Controller (Node.js -> Python Heavy Worker Dispatch Pipeline)
 * Enforces non-blocking event loop by offloading CPU-heavy tasks to Python FastAPI.
 */

import { Context } from 'hono';
import { db } from '../../core/db/pool';
import { env } from '../../core/config/env';
import { CryptoEngine } from '../../core/security/crypto';
import { createReportJob } from './jobs.create';
import { dbSuperAdmin, normalizeJobType, validateJobDispatch } from './jobs.policy';
import { finalizeWorkerCallback } from './jobs.callback';
import { getOwnedJob, listOwnedJobs } from './jobs.read';

export class JobsController {
  public static listJobs = listOwnedJobs;
  public static getJobStatus = getOwnedJob;

  public static async dispatchJob(c: Context) {
    try {
      const user = c.get('user');
      const orgId = c.get('orgId') || user?.orgId;
      const body = await c.req.json<Record<string, any>>().catch(() => null);

      if (!orgId) {
        return c.json(
          { success: false, error: { code: 'ORG_REQUIRED', message: 'Organization ID required' } },
          400
        );
      }

      if (!body?.jobType || typeof body.jobType !== 'string') {
        return c.json(
          { success: false, error: { code: 'VALIDATION_FAILED', message: 'jobType is required' } },
          400
        );
      }

      // Normalised allowlist (no denylist): astrology/paid types in any spelling are unknown here.
      const jobType = normalizeJobType(body.jobType);
      const policyError = jobType
        ? await validateJobDispatch(jobType, user)
        : { status: 400, code: 'VALIDATION_FAILED', message: 'Unsupported jobType' };
      if (policyError || !jobType) {
        return c.json(
          { success: false, error: { code: policyError!.code, message: policyError!.message } },
          policyError!.status as any
        );
      }

      // Shared producer: owner, tenant, public flag and atomic quota (jobs.create.ts).
      const created = await createReportJob({
        jobType,
        payload: body.payload,
        userId: typeof user?.userId === 'string' ? user.userId : null,
        claimedOrgId: orgId,
        superAdmin: await dbSuperAdmin(user),
      });
      if (!created.ok) {
        return c.json({ success: false, error: { code: created.code, message: created.message } }, created.status);
      }
      const { jobId } = created;
      if (!created.dispatched) {
        return c.json(
          {
            success: false,
            error: {
              code: 'WORKER_UNAVAILABLE',
              message:
                'Background worker is not reachable; the job was marked FAILED. Please retry.',
            },
            data: { jobId, status: 'FAILED' },
          },
          503
        );
      }

      return c.json(
        {
          success: true,
          message: 'Job dispatched to background worker pipeline',
          data: {
            jobId,
            status: 'PENDING',
            statusEndpoint: `/api/v1/jobs/${jobId}`,
          },
        },
        202
      );
    } catch (err: any) {
      console.error('[JOBS] dispatchJob failed:', err?.message);
      return c.json(
        { success: false, error: { code: 'DISPATCH_ERROR', message: 'Failed to dispatch job' } },
        500
      );
    }
  }

  /**
   * Internal webhook callback invoked by Python FastAPI worker upon task completion.
   */
  public static async workerCallback(c: Context) {
    const secret = c.req.header('X-Internal-Secret');
    if (!CryptoEngine.safeSecretEqual(secret, env.INTERNAL_WORKER_SECRET)) {
      return c.json({ success: false, error: 'Unauthorized internal call' }, 403);
    }

    try {
      const body = await c.req.json<Record<string, any>>().catch(() => null);
      const jobId = body?.jobId;
      if (!jobId) {
        return c.json({ success: false, error: 'jobId is required' }, 400);
      }

      const status = body?.status === 'FAILED' ? 'FAILED' : 'COMPLETED';
      const result = body?.result || {};
      const isUuid = typeof body?.outputFileId === 'string' &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.outputFileId);
      const job = await finalizeWorkerCallback(work => db.transaction(work), {
        jobId, status, result, outputFileId: isUuid ? body.outputFileId : null,
        errorMessage: body?.errorMessage || null,
      });

      if (!job) {
        return c.json({ success: false, error: 'Job not found' }, 404);
      }

      return c.json({ success: true, message: 'Job status updated', data: job });
    } catch (err: any) {
      return c.json(
        { success: false, error: { code: 'UPDATE_FAILED', message: 'Failed to update job status' } },
        500
      );
    }
  }
}
