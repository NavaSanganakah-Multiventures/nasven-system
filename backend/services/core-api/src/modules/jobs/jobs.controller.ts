/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Jobs Controller (Node.js -> Python Heavy Worker Dispatch Pipeline)
 * Enforces non-blocking event loop by offloading CPU-heavy tasks to Python FastAPI.
 */

import { Context } from 'hono';
import { db } from '../../core/db/pool';
import { env } from '../../core/config/env';
import { CryptoEngine } from '../../core/security/crypto';
import { dispatchJobToWorker } from './jobs.dispatcher';
import { buildJobPayload, dbSuperAdmin, validateJobDispatch, MAX_JOB_PAYLOAD_BYTES } from './jobs.policy';
import { finalizeWorkerCallback } from './jobs.callback';
import { checkJobQuota } from './jobs.quota';

export class JobsController {
  public static async listJobs(c: Context) {
    const user = c.get('user');
    const orgId = c.get('orgId') || user?.orgId;
    const isDbSuperAdmin = await dbSuperAdmin(user);

    if (!orgId && !isDbSuperAdmin) {
      return c.json(
        { success: false, error: { code: 'ORG_REQUIRED', message: 'Organization context required' } },
        400
      );
    }

    try {
      const sql = isDbSuperAdmin
        ? 'SELECT * FROM system_jobs ORDER BY created_at DESC LIMIT 100'
        : 'SELECT * FROM system_jobs WHERE org_id = $1 ORDER BY created_at DESC LIMIT 50';
      const params = isDbSuperAdmin ? [] : [orgId];

      const res = await db.query(sql, params);
      return c.json({ success: true, total: res.rows.length, data: res.rows });
    } catch (err: any) {
      console.error('[JOBS] listJobs failed:', err?.message);
      return c.json({ success: false, error: { code: 'QUERY_FAILED', message: 'Failed to list jobs' } }, 500);
    }
  }

  public static async dispatchJob(c: Context) {
    try {
      const user = c.get('user');
      const orgId = c.get('orgId') || user?.orgId;
      const body = await c.req.json<Record<string, any>>();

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

      // Allowlist + privilege gate (audit 2026-12-13, jobs.policy.ts).
      const jobType = body.jobType.trim();
      const policyError = await validateJobDispatch(jobType, user);
      if (policyError) {
        return c.json(
          { success: false, error: { code: policyError.code, message: policyError.message } },
          policyError.status as any
        );
      }
      // The job owner is the authenticated caller, never a client-supplied id.
      const jobPayload = buildJobPayload(body.payload, user);
      const payloadJson = JSON.stringify(jobPayload);
      if (payloadJson.length > MAX_JOB_PAYLOAD_BYTES) {
        return c.json(
          { success: false, error: { code: 'PAYLOAD_TOO_LARGE', message: 'Job payload exceeds the size limit' } },
          413
        );
      }

      // Per-user and per-org limits for the unprivileged job types (jobs.quota.ts).
      const quotaError = await checkJobQuota(
        (sql, params) => db.query(sql, params), orgId, typeof user?.userId === 'string' ? user.userId : null, jobType
      );
      if (quotaError) {
        return c.json({ success: false, error: { code: quotaError.code, message: quotaError.message } }, 429);
      }

      // 1. Insert initial job record in PostgreSQL
      const insertRes = await db.query(
        `INSERT INTO system_jobs (org_id, job_type, payload, status)
         VALUES ($1, $2, $3, 'PENDING')
         RETURNING *`,
        [orgId, jobType, payloadJson]
      );

      const job = insertRes.rows[0];
      const jobId = job.id;

      // 2. Hand off to the heavy worker before answering. The worker replies as
      //    soon as it accepts the job, so this is fast; awaiting also makes the
      //    dispatch reliable when Cloud Run throttles CPU after the response.
      const dispatched = await dispatchJobToWorker({
        jobId,
        orgId,
        jobType,
        payload: jobPayload,
      });

      if (!dispatched) {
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

  public static async getJobStatus(c: Context) {
    const user = c.get('user');
    const orgId = c.get('orgId') || user?.orgId;
    const jobId = c.req.param('job_id') || '';

    try {
      const isDbSuperAdmin = await dbSuperAdmin(user);
      const sql = isDbSuperAdmin
        ? 'SELECT * FROM system_jobs WHERE id = $1'
        : 'SELECT * FROM system_jobs WHERE id = $1 AND org_id = $2';
      const params = isDbSuperAdmin ? [jobId] : [jobId, orgId];

      const res = await db.query(sql, params);
      if (res.rows.length === 0) {
        return c.json(
          { success: false, error: { code: 'NOT_FOUND', message: 'Job not found' } },
          404
        );
      }

      return c.json({ success: true, data: res.rows[0] });
    } catch (err: any) {
      console.error('[JOBS] getJobStatus failed:', err?.message);
      return c.json(
        { success: false, error: { code: 'QUERY_FAILED', message: 'Failed to load job status' } },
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
