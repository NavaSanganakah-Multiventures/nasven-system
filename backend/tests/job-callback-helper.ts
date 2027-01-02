/**
 * Test helper: the worker side of the claim and callback protocol against a mounted Hono app.
 * Mirrors heavy-worker/app/services/callback.py (per-job HMAC, secret mode).
 */
import { randomBytes } from 'node:crypto';
import { env } from '../services/core-api/src/core/config/env';
import { signCallback, SIGNATURE_HEADER } from '../services/core-api/src/modules/jobs/jobs.callback-auth';

type App = { request: (path: string, init?: RequestInit) => Response | Promise<Response> };

export const callbackSecret = () => (process.env.JOB_CALLBACK_SECRET || '').trim() || env.INTERNAL_WORKER_SECRET;

export async function signedPost(app: App, path: 'claim' | 'callback', body: Record<string, unknown>, claimToken = '', key = callbackSecret()) {
  const raw = JSON.stringify(body);
  return app.request(`/api/v1/jobs/internal/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', [SIGNATURE_HEADER]: signCallback(key, String(body.jobId), claimToken, raw) },
    body: raw,
  });
}

export const randomSha256 = () => randomBytes(32).toString('hex');

/** Output key the worker builds for an astrology job and attempt. */
export const astrologyKey = (jobId: string, attempt: number, zone: 'private' | 'public' = 'private') =>
  `${zone}/astrology_reports/horoscope_${jobId}_a${attempt}.pdf`;

export async function claim(app: App, jobId: string) {
  const res = await signedPost(app, 'claim', { jobId });
  return { res, body: (await res.json()) as any };
}

/** Claim, then report COMPLETED with an output that matches the claim. Returns the callback response. */
export async function completeViaWorker(app: App, jobId: string, extra: Record<string, unknown> = {}) {
  const { body } = await claim(app, jobId);
  if (body.state !== 'CLAIMED') throw new Error(`claim not granted: ${body.state}`);
  const key = astrologyKey(jobId, body.attempt);
  const payload = {
    jobId, status: 'COMPLETED', claimToken: body.claimToken, attempt: body.attempt, outputFileId: null, errorMessage: null,
    result: { file_name: key.split('/').pop(), file_size: 1024, storage_key: key, sha256: randomSha256(), ...extra },
  };
  return signedPost(app, 'callback', payload, body.claimToken);
}
