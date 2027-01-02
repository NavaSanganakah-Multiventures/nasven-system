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
 * SCHEDULER_INVOKER_SUB    optional unique id (token `sub`) of that account; empty skips the check.
 * Any other SCHEDULER_AUTH value falls back to secret (one warning is
 * logged, without the value). Production should set oidc explicitly.
 * Empty expected values deny.
 */
import { logger } from '../observability/logger';
import { metrics } from '../observability/metrics.registry';

export type SchedulerAuthMode = 'secret' | 'oidc';

export interface SchedulerOidcConfig {
  audience: string;
  invokerServiceAccount: string;
  invokerSub: string;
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
    invokerSub: (process.env.SCHEDULER_INVOKER_SUB || '').trim(),
  };
}

/**
 * Startup check (never throws, never logs values). Exposes the mode as the gauge
 * nasven_scheduler_auth_mode{mode} and returns the warning events it logged.
 * Fail-closed is deliberately not used: the default stays secret for the VPS, and
 * a production Core without scheduler jobs would stop booting. Returns the events for tests.
 */
export function checkSchedulerAuthAtStartup(): string[] {
  const mode = getSchedulerAuthMode();
  const gauge = metrics.gauge('nasven_scheduler_auth_mode', 'Scheduler auth mode in effect (1 = active)', ['mode']);
  gauge.set(mode === 'oidc' ? 1 : 0, { mode: 'oidc' });
  gauge.set(mode === 'secret' ? 1 : 0, { mode: 'secret' });
  const events: string[] = [];
  const production = (process.env.NODE_ENV || '').trim() === 'production';
  if (production && mode === 'secret') events.push('scheduler.secret_mode_in_production');
  if (mode === 'oidc') {
    const cfg = getSchedulerOidcConfig();
    if (!cfg.audience || !cfg.invokerServiceAccount) events.push('scheduler.oidc_config_incomplete');
  }
  const hints: Record<string, string> = {
    'scheduler.secret_mode_in_production': 'SCHEDULER_AUTH=secret in production; set oidc',
    'scheduler.oidc_config_incomplete': 'SCHEDULER_OIDC_AUDIENCE and SCHEDULER_INVOKER_SA must both be set; every tick is denied until then',
  };
  for (const event of events) logger.warn(event, { mode, hint: hints[event] });
  return events;
}
