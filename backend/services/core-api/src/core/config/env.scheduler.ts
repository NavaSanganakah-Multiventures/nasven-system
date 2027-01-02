/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cloud Scheduler caller authentication configuration (sibling of env.jobs.ts,
 * so it is allowed to read process.env under Rule 18). Read on every call.
 *
 * SCHEDULER_AUTH (fail closed: anything but the two values below denies every scheduler call):
 *   oidc    Google OIDC ID token in Authorization: Bearer; secrets are ignored.
 *   secret  X-Internal-Secret, VPS legacy only, never on Cloud Run (K_SERVICE, CLOUD_RUN_JOB or PLATFORM=cloud-run).
 * SCHEDULER_OIDC_AUDIENCE  exact audience (the Core URL the scheduler targets).
 * SCHEDULER_INVOKER_SA     expected service account email of the scheduler job.
 * SCHEDULER_INVOKER_SUB    optional unique id (token `sub`) of that account; empty skips the check.
 * SCHEDULER_TICK_SECRET    secret mode only: the outbox tick secret. JOB_RECONCILE_SECRET is the
 *                          reconcile secret. INTERNAL_WORKER_SECRET is never accepted on these routes.
 * oidc with an empty audience or service account also denies.
 */
import { logger } from '../observability/logger';
import { metrics } from '../observability/metrics.registry';

export type SchedulerAuthMode = 'secret' | 'oidc' | 'denied';

export interface SchedulerOidcConfig {
  audience: string;
  invokerServiceAccount: string;
  invokerSub: string;
}

export function isCloudRun(): boolean {
  return Boolean((process.env.K_SERVICE || '').trim()) || Boolean((process.env.CLOUD_RUN_JOB || '').trim()) || (process.env.PLATFORM || '').trim().toLowerCase() === 'cloud-run';
}

/** Why the mode is denied ('' when it is not), for the startup log. Never contains values. */
function denyReason(): string {
  const raw = (process.env.SCHEDULER_AUTH || '').trim().toLowerCase();
  if (raw === 'oidc') {
    const cfg = getSchedulerOidcConfig();
    return cfg.audience && cfg.invokerServiceAccount ? '' : 'oidc_config_incomplete';
  }
  if (raw === 'secret') return isCloudRun() ? 'secret_mode_on_cloud_run' : '';
  return raw === '' ? 'mode_not_set' : 'mode_unrecognised';
}

export function getSchedulerAuthMode(): SchedulerAuthMode {
  if (denyReason()) return 'denied';
  return (process.env.SCHEDULER_AUTH || '').trim().toLowerCase() === 'oidc' ? 'oidc' : 'secret';
}

/** Secret mode only: the outbox tick secret. Empty never matches. */
export function getTickSecret(): string {
  return (process.env.SCHEDULER_TICK_SECRET || '').trim();
}

export function getSchedulerOidcConfig(): SchedulerOidcConfig {
  return {
    audience: (process.env.SCHEDULER_OIDC_AUDIENCE || '').trim(),
    invokerServiceAccount: (process.env.SCHEDULER_INVOKER_SA || '').trim(),
    invokerSub: (process.env.SCHEDULER_INVOKER_SUB || '').trim(),
  };
}

/**
 * Startup check (never throws, never logs values). Exposes the mode as the gauge
 * nasven_scheduler_auth_mode{mode} and logs an error when every scheduler call will be denied.
 * Booting is not blocked, so a Core without scheduler jobs keeps serving. Returns the events for tests.
 */
export function checkSchedulerAuthAtStartup(): string[] {
  const mode = getSchedulerAuthMode();
  const gauge = metrics.gauge('nasven_scheduler_auth_mode', 'Scheduler auth mode in effect (1 = active)', ['mode']);
  for (const m of ['oidc', 'secret', 'denied']) gauge.set(mode === m ? 1 : 0, { mode: m });
  const events: string[] = [];
  const reason = denyReason();
  if (reason) {
    events.push(`scheduler.auth_denied.${reason}`);
    logger.error('scheduler.auth_denied', { reason, hint: 'set SCHEDULER_AUTH=oidc with SCHEDULER_OIDC_AUDIENCE and SCHEDULER_INVOKER_SA (secret only on a VPS); scheduler routes answer 503 until then' });
  } else if (mode === 'secret' && (process.env.NODE_ENV || '').trim() === 'production') {
    events.push('scheduler.secret_mode_in_production');
    logger.warn('scheduler.secret_mode_in_production', { hint: 'SCHEDULER_AUTH=secret in production; prefer oidc' });
  }
  return events;
}
