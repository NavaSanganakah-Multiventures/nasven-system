/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Job dispatch mode configuration (kept out of env.ts, Rule 12; sibling of
 * env.integrations.ts, so it is allowed to read process.env under Rule 18).
 *
 * JOB_DISPATCH_MODE:
 *   direct       (default) Core calls the worker's /internal/jobs/dispatch over HTTP.
 *   cloud-tasks  Core enqueues a Cloud Task that calls the worker's /internal/jobs/run.
 * Any other value falls back to direct. Values are read on every call so tests
 * and operators can switch modes without a module reload.
 */

export type JobDispatchMode = 'direct' | 'cloud-tasks';

export interface CloudTasksConfig {
  project: string;
  location: string;
  queue: string;
  invokerServiceAccount: string;
}

export function getDispatchMode(): JobDispatchMode {
  const raw = (process.env.JOB_DISPATCH_MODE || '').trim().toLowerCase();
  return raw === 'cloud-tasks' ? 'cloud-tasks' : 'direct';
}

export function getCloudTasksConfig(): CloudTasksConfig {
  const read = (name: string) => (process.env[name] || '').trim();
  return {
    project: read('GCP_PROJECT') || read('GOOGLE_CLOUD_PROJECT'),
    location: read('CLOUD_TASKS_LOCATION') || 'asia-south1',
    queue: read('CLOUD_TASKS_QUEUE') || 'nasven-heavy-jobs',
    invokerServiceAccount: read('CLOUD_TASKS_INVOKER_SA'),
  };
}
