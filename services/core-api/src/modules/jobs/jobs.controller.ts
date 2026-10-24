/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Jobs Controller (Node.js -> Python Heavy Worker Dispatch Pipeline)
 * Enforces non-blocking event loop by offloading CPU-heavy tasks.
 */

import { Context } from 'hono';
import { env } from '../../core/config/env';

const jobsCatalog = new Map<string, any>();

export class JobsController {
  public static async dispatchJob(c: Context) {
    try {
      const user = c.get('user');
      const orgId = c.get('orgId') || user?.orgId || 'org_system';
      const body = await c.req.json();

      if (!body.jobType) {
        return c.json(
          { success: false, error: { code: 'VALIDATION_FAILED', message: 'jobType is required' } },
          400
        );
      }

      const jobId = `job_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      const jobRecord = {
        id: jobId,
        orgId,
        jobType: body.jobType, // 'PDF_INVOICE', 'OCR_EXTRACT', 'BULK_IMPORT', 'AI_REPORT'
        status: 'PENDING',
        payload: body.payload || {},
        result: {},
        outputFileId: null,
        errorMessage: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      jobsCatalog.set(jobId, jobRecord);

      // Async non-blocking dispatch to Python FastAPI worker with internal secret
      void fetch(`${env.PYTHON_WORKER_URL}/internal/jobs/dispatch`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Internal-Secret': env.INTERNAL_WORKER_SECRET,
        },
        body: JSON.stringify({
          jobId,
          orgId,
          jobType: body.jobType,
          payload: body.payload || {},
        }),
      }).catch((err) => {
        console.warn(`[JOBS-DISPATCH] Python worker dispatch notification: ${err.message}`);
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
    const jobId = c.req.param('job_id') || '';
    const job = jobsCatalog.get(jobId);

    if (!job) {
      return c.json(
        { success: false, error: { code: 'NOT_FOUND', message: 'Job not found' } },
        404
      );
    }

    return c.json({ success: true, data: job });
  }

  /**
   * Internal webhook callback invoked by Python FastAPI upon task completion.
   */
  public static async workerCallback(c: Context) {
    const secret = c.req.header('X-Internal-Secret');
    if (secret !== env.INTERNAL_WORKER_SECRET) {
      return c.json({ success: false, error: 'Unauthorized internal call' }, 403);
    }

    const body = await c.req.json();
    const job = jobsCatalog.get(body.jobId);
    if (job) {
      job.status = body.status || 'COMPLETED';
      job.result = body.result || {};
      job.outputFileId = body.outputFileId || null;
      job.errorMessage = body.errorMessage || null;
      job.updatedAt = new Date().toISOString();
    }

    return c.json({ success: true, message: 'Job status updated' });
  }
}
