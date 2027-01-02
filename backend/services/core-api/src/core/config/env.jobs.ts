/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Job dispatch mode configuration (kept out of env.ts, Rule 12; sibling of
 * env.integrations.ts, so it is allowed to read process.env under Rule 18).
 *
 * JOB_DISPATCH_MODE:
 *   direct       (default) Core calls the worker's /internal/jobs/dispatch over HTTP.
 *   cloud-tasks  Core enqueues a Cloud Task that calls the worker's /internal/jobs/run.
 * CLOUD_TASKS_WORKER_URL is the https URL of the private worker and is used only
 * in cloud-tasks mode. PYTHON_WORKER_URL keeps the VPS worker, so switching the
 * mode back to direct needs no URL change (kill switch).
 * Any other value falls back to direct. Values are read on every call so tests
 * and operators can switch modes without a module reload.
 */

export type JobDispatchMode = 'direct' | 'cloud-tasks';

export interface CloudTasksConfig {
  project: string;
  location: string;
  queue: string;
  invokerServiceAccount: string;
  workerUrl: string;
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
    workerUrl: read('CLOUD_TASKS_WORKER_URL').replace(/\/+$/, ''),
  };
}

export interface JobQuotaConfig {
  userActive: number;
  orgActive: number;
  userPerHour: number;
  orgPerHour: number;
}

function positiveInt(name: string, fallback: number): number {
  const n = Number((process.env[name] || '').trim());
  return Number.isInteger(n) && n >= 1 && n <= 100_000 ? n : fallback;
}

/** Per-user and per-organization job limits (pending at once, created per hour). */
export function getJobQuotaConfig(): JobQuotaConfig {
  return {
    userActive: positiveInt('JOB_QUOTA_USER_ACTIVE', 3),
    orgActive: positiveInt('JOB_QUOTA_ORG_ACTIVE', 10),
    userPerHour: positiveInt('JOB_QUOTA_USER_PER_HOUR', 20),
    orgPerHour: positiveInt('JOB_QUOTA_ORG_PER_HOUR', 100),
  };
}

/** Dedicated secret for the reconcile endpoint; empty means it falls back to the worker secret. */
export function getReconcileSecret(): string {
  return (process.env.JOB_RECONCILE_SECRET || '').trim();
}

export type CallbackAuthMode = 'secret' | 'iam';

export interface CallbackAuthConfig {
  mode: CallbackAuthMode;
  /** iam mode: expected ID token audience (this Core service URL). */
  audience: string;
  /** iam mode: the only account allowed to call back (the worker runtime service account). */
  workerServiceAccount: string;
  /** Key of the per-job HMAC. Empty means the caller falls back to INTERNAL_WORKER_SECRET. */
  secret: string;
}

/**
 * Worker callback and claim authentication. iam mode (default whenever jobs run
 * through Cloud Tasks, and the only mode there) needs a Google ID token AND the
 * per-job HMAC. secret mode (VPS direct path, no Google identity) needs the HMAC only. Missing iam settings
 * reject every call instead of falling back to a weaker mode.
 */
export function getCallbackAuthConfig(): CallbackAuthConfig {
  const read = (name: string) => (process.env[name] || '').trim();
  const raw = read('JOB_CALLBACK_AUTH').toLowerCase();
  // Cloud Tasks dispatch always means iam: a JOB_CALLBACK_AUTH=secret override would drop the ID token check.
  const queueMode = getDispatchMode() === 'cloud-tasks';
  const mode: CallbackAuthMode = queueMode ? 'iam' : raw === 'iam' || raw === 'secret' ? raw : 'secret';
  return {
    mode,
    audience: read('JOB_CALLBACK_AUDIENCE').replace(/\/+$/, ''),
    workerServiceAccount: read('JOB_CALLBACK_WORKER_SA'),
    secret: read('JOB_CALLBACK_SECRET'),
  };
}

/** Seconds a claim blocks a second worker. Above the worker timeout (240 s) plus the callback. */
export const JOB_LEASE_SECONDS = 300;

/** Reconcile age floor, in minutes. See jobs.reconcile.ts for the reasoning behind the default. */
export const RECONCILE_MIN_MINUTES_DEFAULT = 60;

/** JOB_RECONCILE_MIN_MINUTES: whole minutes between 20 and 1440, otherwise the default. */
export function getReconcileMinMinutes(): number {
  const n = Number((process.env.JOB_RECONCILE_MIN_MINUTES || '').trim());
  return Number.isInteger(n) && n >= 20 && n <= 24 * 60 ? n : RECONCILE_MIN_MINUTES_DEFAULT;
}
