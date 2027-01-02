/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cloud Scheduler caller authentication configuration (sibling of env.jobs.ts,
 * so it is allowed to read process.env under Rule 18). Read on every call.
 *
 * SCHEDULER_AUTH:
 *   secret (default) X-Internal-Secret shared secret (INTERNAL_WORKER_SECRET).
 *   oidc             Google OIDC ID token in Authorization: Bearer; secret ignored.
 * SCHEDULER_OIDC_AUDIENCE  exact audience (the Core URL the scheduler targets).
 * SCHEDULER_INVOKER_SA     expected service account email of the scheduler job.
 * Any other SCHEDULER_AUTH value falls back to secret (one warning is
 * logged, without the value). Production should set oidc explicitly.
 * Empty expected values deny.
 */
import { logger } from '../observability/logger';

export type SchedulerAuthMode = 'secret' | 'oidc';

export interface SchedulerOidcConfig {
  audience: string;
  invokerServiceAccount: string;
}

let warnedUnknown = false;

export function getSchedulerAuthMode(): SchedulerAuthMode {
  const raw = (process.env.SCHEDULER_AUTH || '').trim().toLowerCase();
  if (raw === 'oidc') return 'oidc';
  if (raw !== '' && raw !== 'secret' && !warnedUnknown) {
    warnedUnknown = true;
    logger.warn('scheduler.auth_mode_unrecognised', { fallback: 'secret' });
  }
  return 'secret';
}

export function getSchedulerOidcConfig(): SchedulerOidcConfig {
  return {
    audience: (process.env.SCHEDULER_OIDC_AUDIENCE || '').trim(),
    invokerServiceAccount: (process.env.SCHEDULER_INVOKER_SA || '').trim(),
  };
}
