/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Jobs Controller (Node.js -> Python Heavy Worker Dispatch Pipeline)
 * Enforces non-blocking event loop by offloading CPU-heavy tasks to Python FastAPI.
 */

import { Context } from 'hono';
import { db } from '../../core/db/pool';
import { env } from '../../core/config/env';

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

      // 2. Dispatch non-blocking asynchronous call to Python Heavy Worker
      fetch(`${env.PYTHON_WORKER_URL}/internal/jobs/dispatch`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Internal-Secret': env.INTERNAL_WORKER_SECRET,
        },
        body: JSON.stringify({
          jobId,
          orgId,
          jobType: body.jobType.trim(),
          payload: body.payload || {},
        }),
        signal: AbortSignal.timeout(5000),
      }).catch((dispatchErr) => {
        // Log worker communication error without interrupting the client response
        console.warn(`[JOBS] Heavy worker dispatch notice for job ${jobId}: ${dispatchErr.message}`);
      });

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
    if (secret !== env.INTERNAL_WORKER_SECRET) {
      return c.json({ success: false, error: 'Unauthorized internal call' }, 403);
    }

    try {
      const body = await c.req.json();
      const jobId = body?.jobId;
      if (!jobId) {
        return c.json({ success: false, error: 'jobId is required' }, 400);
      }

      const status = body?.status === 'FAILED' ? 'FAILED' : 'COMPLETED';
      const result = body?.result || {};
      const isUuid = typeof body?.outputFileId === 'string' &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.outputFileId);
      const outputFileId = isUuid ? body.outputFileId : null;
      const errorMessage = body?.errorMessage || null;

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
