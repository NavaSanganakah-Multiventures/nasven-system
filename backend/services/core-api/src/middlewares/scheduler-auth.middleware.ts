/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Caller authentication for Cloud Scheduler driven internal endpoints.
 * 401 = missing or malformed credentials, 403 = invalid caller, 503 = Google
 * JWKS unavailable (retryable, not the caller's fault). Bodies are generic. Nothing downstream runs, and no body is read, before auth passes.
 */
import type { Context, Next } from 'hono';
import { env } from '../core/config/env';
import { getSchedulerAuthMode, getSchedulerOidcConfig } from '../core/config/env.scheduler';
import { CryptoEngine } from '../core/security/crypto';
import { verifyGoogleIdToken, type JwksFetch } from '../core/security/google-oidc';
import { metrics } from '../core/observability/metrics.registry';

export const SCHEDULER_MAX_BODY_BYTES = 1024;
/** Google ID tokens are about 1 KB. Anything longer is refused before decoding. */
export const SCHEDULER_MAX_TOKEN_CHARS = 4096;

let jwksFetch: JwksFetch | undefined;
/** Test hook: inject the JWKS fetch. Pass undefined to restore the default. */
export function setSchedulerJwksFetch(f: JwksFetch | undefined): void {
  jwksFetch = f;
}

function record(outcome: string): void {
  metrics
    .counter('nasven_scheduler_auth_total', 'Scheduler endpoint auth outcomes', ['outcome'])
    .inc({ outcome });
}

const DENY_BODY = { 401: 'Unauthorized', 403: 'Forbidden', 503: 'Service unavailable' } as const;

function deny(c: Context, status: 401 | 403 | 503, outcome: string) {
  record(outcome);
  return c.json({ success: false, error: DENY_BODY[status] }, status);
}

/**
 * Builds the guard. In secret mode the expected secret comes from the callback, so an
 * endpoint can use its own secret (jobs reconcile: JOB_RECONCILE_SECRET) while OIDC mode is shared.
 */
export function createSchedulerAuth(expectedSecret: () => string) {
  return async function schedulerAuth(c: Context, next: Next) {
    if (c.req.method !== 'POST') return c.json({ success: false, error: 'Method not allowed' }, 405);

    const len = c.req.header('Content-Length');
    const declared = len === undefined ? 0 : Number(len);
    if (!Number.isInteger(declared) || declared < 0 || declared > SCHEDULER_MAX_BODY_BYTES) {
      record('too_large');
      return c.json({ success: false, error: 'Payload too large' }, 413);
    }
    if (c.req.header('Transfer-Encoding')) {
      record('too_large');
      return c.json({ success: false, error: 'Payload too large' }, 413);
    }

    if (getSchedulerAuthMode() === 'oidc') {
      const match = /^Bearer ([A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+)$/.exec(
        c.req.header('Authorization') || ''
      );
      if (!match || match[1].length > SCHEDULER_MAX_TOKEN_CHARS) return deny(c, 401, 'oidc_missing');
      const cfg = getSchedulerOidcConfig();
      const res = await verifyGoogleIdToken(
        match[1],
        { audience: cfg.audience, email: cfg.invokerServiceAccount, sub: cfg.invokerSub },
        jwksFetch
      );
      if (!res.ok && res.reason === 'unavailable') return deny(c, 503, 'oidc_jwks_unavailable');
      if (!res.ok) return res.reason === 'malformed' ? deny(c, 401, 'oidc_malformed') : deny(c, 403, 'oidc_denied');
    } else {
      const provided = (c.req.header('X-Internal-Secret') || '').trim();
      if (!provided) return deny(c, 401, 'secret_missing');
      const expected = expectedSecret().trim();
      if (!CryptoEngine.safeSecretEqual(provided, expected)) return deny(c, 403, 'secret_denied');
    }
    record('ok');
    await next();
  };
}

export const schedulerAuthMiddleware = createSchedulerAuth(() => env.INTERNAL_WORKER_SECRET);
