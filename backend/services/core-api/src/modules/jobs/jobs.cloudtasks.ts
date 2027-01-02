/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cloud Tasks enqueue over REST (no SDK dependency).
 *
 * The task name is job-<jobId>, so a repeated enqueue returns 409 ALREADY_EXISTS
 * and counts as success. The task carries no shared secret: Cloud Tasks attaches
 * an OIDC token for the invoker service account and the worker's Cloud Run IAM
 * authenticates it. Tokens and payloads are never logged. The target is
 * CLOUD_TASKS_WORKER_URL (not PYTHON_WORKER_URL, which stays the VPS worker).
 */

import { getCloudTasksConfig } from '../../core/config/env.jobs';
import type { WorkerJob } from './jobs.dispatcher';

const TIMEOUT_MS = 10_000;
const METADATA_TOKEN_URL =
  'http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token';

export interface CloudTasksDeps {
  fetchFn?: typeof fetch;
  getToken?: () => Promise<string>;
}

async function metadataToken(fetchFn: typeof fetch): Promise<string> {
  const res = await fetchFn(METADATA_TOKEN_URL, {
    headers: { 'Metadata-Flavor': 'Google' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`metadata token HTTP ${res.status}`);
  const body = (await res.json()) as { access_token?: string };
  if (!body.access_token) throw new Error('metadata token missing');
  return body.access_token;
}

/** Build the Cloud Tasks REST request for one job (exported for tests). */
export function buildTaskRequest(job: WorkerJob) {
  const cfg = getCloudTasksConfig();
  const workerUrl = cfg.workerUrl;
  const parent = `projects/${cfg.project}/locations/${cfg.location}/queues/${cfg.queue}`;
  return {
    url: `https://cloudtasks.googleapis.com/v2/${parent}/tasks`,
    body: {
      task: {
        name: `${parent}/tasks/job-${job.jobId}`,
        dispatchDeadline: '300s',
        httpRequest: {
          httpMethod: 'POST',
          url: `${workerUrl}/internal/jobs/run`,
          headers: { 'Content-Type': 'application/json' },
          body: Buffer.from(JSON.stringify(job)).toString('base64'),
          oidcToken: { serviceAccountEmail: cfg.invokerServiceAccount, audience: workerUrl },
        },
      },
    },
  };
}

/** Enqueue one job. Returns true when the task exists in the queue. Never throws. */
export async function enqueueCloudTask(job: WorkerJob, deps: CloudTasksDeps = {}): Promise<boolean> {
  const fetchFn = deps.fetchFn ?? fetch;
  const cfg = getCloudTasksConfig();
  if (!cfg.project || !cfg.invokerServiceAccount || !/^https:\/\/[^/\s]+$/.test(cfg.workerUrl)) {
    console.warn('[JOBS] cloud-tasks mode needs GCP_PROJECT, CLOUD_TASKS_INVOKER_SA and an https CLOUD_TASKS_WORKER_URL');
    return false;
  }
  try {
    const token = await (deps.getToken ? deps.getToken() : metadataToken(fetchFn));
    const req = buildTaskRequest(job);
    const res = await fetchFn(req.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(req.body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (res.ok || res.status === 409) return true;
    console.warn(`[JOBS] Cloud Tasks rejected job ${job.jobId}: HTTP ${res.status}`);
  } catch (err: any) {
    console.warn(`[JOBS] Cloud Tasks enqueue error for ${job.jobId}: ${err?.message || err}`);
  }
  return false;
}
