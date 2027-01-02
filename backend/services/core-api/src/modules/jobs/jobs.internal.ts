/**
 * Internal endpoints used by the heavy worker: claim and callback.
 * Both read the raw body once (the HMAC covers its bytes) and authenticate
 * before any database access. Responses never echo the request body.
 */
import type { Context } from 'hono';
import { db } from '../../core/db/pool';
import { authenticateWorker, type AuthDeps } from './jobs.callback-auth';
import { claimJob, releaseClaim } from './jobs.claim';
import { CallbackRejected } from './jobs.callback-guard';
import { finalizeWorkerCallback } from './jobs.callback';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_BODY_BYTES = 1024 * 1024;

export interface InternalDeps extends AuthDeps {
  transaction?: typeof db.transaction;
  query?: (sql: string, params?: unknown[]) => Promise<any>;
}

async function readAuthenticated(c: Context, claimToken: (b: Record<string, any>) => string, deps: InternalDeps) {
  const raw = await c.req.text();
  let body: Record<string, any> | null = null;
  try { body = raw.length <= MAX_BODY_BYTES ? JSON.parse(raw) : null; } catch { body = null; }
  const jobId = typeof body?.jobId === 'string' ? body.jobId : '';
  const token = body ? claimToken(body) : '';
  const failure = await authenticateWorker(c, raw, jobId, token, deps);
  if (failure) {
    console.warn(`[JOBS] internal call rejected: ${failure.code}`);
    return { response: c.json({ success: false, error: { code: failure.code, message: 'Unauthorized internal call' } }, failure.status) };
  }
  if (!body || !UUID.test(jobId)) {
    return { response: c.json({ success: false, error: { code: 'VALIDATION_FAILED', message: 'A valid jobId is required' } }, 400) };
  }
  return { body, jobId };
}

/** POST /api/v1/jobs/internal/claim */
export async function workerClaim(c: Context, deps: InternalDeps = {}) {
  const read = await readAuthenticated(c, () => '', deps);
  if (!read.body) return read.response;
  try {
    const out = await claimJob(deps.query ?? ((sql, params) => db.query(sql, params)), read.jobId);
    if (out.state === 'LEASE_HELD') return c.json({ success: false, ...out }, 409);
    return c.json({ success: true, ...out });
  } catch (err: any) {
    console.error('[JOBS] claim failed:', err?.message);
    return c.json({ success: false, error: { code: 'CLAIM_FAILED', message: 'Failed to claim job' } }, 500);
  }
}

/** POST /api/v1/jobs/internal/release: the worker gives its claim back after a transient failure. */
export async function workerRelease(c: Context, deps: InternalDeps = {}) {
  const read = await readAuthenticated(c, b => (typeof b.claimToken === 'string' ? b.claimToken : ''), deps);
  if (!read.body) return read.response;
  try {
    const token = typeof read.body.claimToken === 'string' ? read.body.claimToken : '';
    const released = await releaseClaim(deps.query ?? ((sql, params) => db.query(sql, params)), read.jobId, token, read.body.attempt);
    return c.json({ success: true, released });
  } catch (err: any) {
    console.error('[JOBS] release failed:', err?.message);
    return c.json({ success: false, error: { code: 'RELEASE_FAILED', message: 'Failed to release claim' } }, 500);
  }
}

/** POST /api/v1/jobs/internal/callback */
export async function workerCallback(c: Context, deps: InternalDeps = {}) {
  const read = await readAuthenticated(c, b => (typeof b.claimToken === 'string' ? b.claimToken : ''), deps);
  if (!read.body) return read.response;
  const { body, jobId } = read;
  try {
    const job = await finalizeWorkerCallback(deps.transaction ?? (work => db.transaction(work)), {
      jobId,
      status: body.status === 'FAILED' ? 'FAILED' : 'COMPLETED',
      result: body.result && typeof body.result === 'object' ? body.result : {},
      outputFileId: typeof body.outputFileId === 'string' && UUID.test(body.outputFileId) ? body.outputFileId : null,
      errorMessage: body.errorMessage || null,
      claimToken: typeof body.claimToken === 'string' ? body.claimToken : '',
      attempt: body.attempt,
    });
    if (!job) return c.json({ success: false, error: 'Job not found' }, 404);
    return c.json({ success: true, message: 'Job status updated', data: job });
  } catch (err: any) {
    if (err instanceof CallbackRejected) {
      console.warn(`[JOBS] callback rejected: ${err.code}`);
      return c.json({ success: false, error: { code: err.code, message: err.message } }, err.status);
    }
    return c.json({ success: false, error: { code: 'UPDATE_FAILED', message: 'Failed to update job status' } }, 500);
  }
}
