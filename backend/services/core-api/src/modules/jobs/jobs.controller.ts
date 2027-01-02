/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Jobs Controller (Node.js -> Python Heavy Worker Dispatch Pipeline)
 * Enforces non-blocking event loop by offloading CPU-heavy tasks to Python FastAPI.
 */

import { Context } from 'hono';
import { createReportJob } from './jobs.create';
import { dbSuperAdmin, normalizeJobType, validateJobDispatch } from './jobs.policy';
import { workerCallback } from './jobs.internal';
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

  /** Internal worker callback (see jobs.internal.ts). */
  public static workerCallback = (c: Context) => workerCallback(c);
}
