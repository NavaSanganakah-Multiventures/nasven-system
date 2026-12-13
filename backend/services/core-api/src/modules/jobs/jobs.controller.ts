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

export class JobsController {
  public static async listJobs(c: Context) {
    const user = c.get('user');
    const orgId = c.get('orgId') || user?.orgId;

    if (!orgId && !user?.isSuperAdmin) {
      return c.json(
        { success: false, error: { code: 'ORG_REQUIRED', message: 'Organization context required' } },
        400
      );
    }

    try {
      const sql = user?.isSuperAdmin
        ? 'SELECT * FROM system_jobs ORDER BY created_at DESC LIMIT 100'
        : 'SELECT * FROM system_jobs WHERE org_id = $1 ORDER BY created_at DESC LIMIT 50';
      const params = user?.isSuperAdmin ? [] : [orgId];

      const res = await db.query(sql, params);
      return c.json({ success: true, total: res.rows.length, data: res.rows });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'QUERY_FAILED', message: err.message } }, 500);
    }
  }

  public static async dispatchJob(c: Context) {
    try {
      const user = c.get('user');
      const orgId = c.get('orgId') || user?.orgId;
      const body = await c.req.json();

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

      // 1. Insert initial job record in PostgreSQL
      const insertRes = await db.query(
        `INSERT INTO system_jobs (org_id, job_type, payload, status)
         VALUES ($1, $2, $3, 'PENDING')
         RETURNING *`,
        [orgId, body.jobType.trim(), JSON.stringify(body.payload || {})]
      );

      const job = insertRes.rows[0];
      const jobId = job.id;

      // 2. Hand off to the heavy worker before answering. The worker replies as
      //    soon as it accepts the job, so this is fast; awaiting also makes the
      //    dispatch reliable when Cloud Run throttles CPU after the response.
      const dispatched = await dispatchJobToWorker({
        jobId,
        orgId,
        jobType: body.jobType.trim(),
        payload: body.payload || {},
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
      return c.json(
        { success: false, error: { code: 'DISPATCH_ERROR', message: err.message } },
        500
      );
    }
  }

  public static async getJobStatus(c: Context) {
    const user = c.get('user');
    const orgId = c.get('orgId') || user?.orgId;
    const jobId = c.req.param('job_id') || '';

    try {
      const sql = user?.isSuperAdmin
        ? 'SELECT * FROM system_jobs WHERE id = $1'
        : 'SELECT * FROM system_jobs WHERE id = $1 AND org_id = $2';
      const params = user?.isSuperAdmin ? [jobId] : [jobId, orgId];

      const res = await db.query(sql, params);
      if (res.rows.length === 0) {
        return c.json(
          { success: false, error: { code: 'NOT_FOUND', message: 'Job not found' } },
          404
        );
      }

      return c.json({ success: true, data: res.rows[0] });
    } catch (err: any) {
      return c.json(
        { success: false, error: { code: 'QUERY_FAILED', message: err.message } },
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
      const body = await c.req.json().catch(() => null);
      const jobId = body?.jobId;
      if (!jobId) {
        return c.json({ success: false, error: 'jobId is required' }, 400);
      }

      const status = body?.status === 'FAILED' ? 'FAILED' : 'COMPLETED';
      const result = body?.result || {};
      const isUuid = typeof body?.outputFileId === 'string' &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.outputFileId);
      let outputFileId = isUuid ? body.outputFileId : null;
      const errorMessage = body?.errorMessage || null;

      // Automatically register generated file in media_files vault
      if (!outputFileId && status === 'COMPLETED' && result?.file_name) {
        try {
          const jobRes = await db.query('SELECT org_id, job_type, payload FROM system_jobs WHERE id = $1', [jobId]);
          const jobOrgId = jobRes.rows[0]?.org_id || '00000000-0000-0000-0000-000000000001';
          const jobPayload = jobRes.rows[0]?.payload || {};

          let uploaderId = jobPayload.userId || jobPayload.uploadedBy;
          if (!uploaderId) {
            const memberRes = await db.query(
              'SELECT user_id FROM organization_members WHERE org_id = $1 LIMIT 1',
              [jobOrgId]
            );
            uploaderId = memberRes.rows[0]?.user_id;
          }
          if (!uploaderId) {
            const userRes = await db.query('SELECT id FROM users LIMIT 1');
            uploaderId = userRes.rows[0]?.id;
          }

          if (uploaderId) {
            const storageDriver =
              result.storage_driver === 'cloudflare_r2' ? 'cloudflare_r2' : 'vps_local_disk';
            // Never trust a worker-supplied is_public flag (audit 2026-12-13):
            // derive visibility from the storage key zone server-side, and
            // default to the private zone when no key is supplied.
            const storageKey =
              typeof result.storage_key === 'string' && result.storage_key.trim().length > 0
                ? result.storage_key
                : `private/invoices/${result.file_name}`;
            const isPublic = storageKey.startsWith('public/');
            const mediaInsert = await db.query(
              `INSERT INTO media_files (org_id, uploaded_by, file_name, file_size, mime_type, storage_driver, storage_key, is_public)
               VALUES ($1, $2, $3, $4, 'application/pdf', $5, $6, $7)
               RETURNING id`,
              [
                jobOrgId,
                uploaderId,
                result.file_name,
                Number(result.file_size) || 0,
                storageDriver,
                storageKey,
                isPublic,
              ]
            );
            if (mediaInsert.rows.length > 0) {
              outputFileId = mediaInsert.rows[0].id;
              result.file_id = outputFileId;
              result.download_url = isPublic
                ? `/api/v1/storage/public/${outputFileId}`
                : `/api/v1/storage/files/${outputFileId}`;
            }
          }
        } catch (mediaErr) {
          console.warn('[JOBS_CALLBACK] media_files indexing notice:', mediaErr);
        }
      }

      const res = await db.query(
        `UPDATE system_jobs
         SET status = $1,
             result = $2,
             output_file_id = $3,
             error_message = $4,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $5
         RETURNING *`,
        [status, JSON.stringify(result), outputFileId, errorMessage, jobId]
      );

      if (res.rows.length === 0) {
        return c.json({ success: false, error: 'Job not found' }, 404);
      }

      return c.json({ success: true, message: 'Job status updated', data: res.rows[0] });
    } catch (err: any) {
      return c.json(
        { success: false, error: { code: 'UPDATE_FAILED', message: err.message } },
        500
      );
    }
  }
}
