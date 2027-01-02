/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Caller authentication for Cloud Scheduler driven internal endpoints.
 * 401 = missing or malformed credentials, 403 = invalid caller, 429 = verification budget
 * spent (scheduler-abuse-guard.ts), 503 = auth mode denied or Google JWKS unavailable
 * (retryable, not the caller's fault). Bodies are generic. Nothing downstream runs before auth passes.
 * The body is bounded after auth by schedulerBodyGuard (real bytes, not the header).
 */
import type { Context, Next } from 'hono';
import { getSchedulerAuthMode, getSchedulerOidcConfig, getTickSecret } from '../core/config/env.scheduler';
import { CryptoEngine } from '../core/security/crypto';
import { GoogleKeysUnavailable, GoogleTokenMalformed, verifyGoogleIdToken, type GoogleVerifyDeps } from '../core/security/google-id-token';
import { metrics } from '../core/observability/metrics.registry';
import { bearerToken, screenToken, reserveVerifyBudget, refundVerifyBudget } from './scheduler-abuse-guard';

export const SCHEDULER_MAX_BODY_BYTES = 1024;

let verifyDeps: GoogleVerifyDeps = {};
/** Test hook: inject the JWKS fetch. Pass undefined to restore the default. */
export function setSchedulerJwksFetch(f: typeof fetch | undefined): void {
  verifyDeps = f ? { fetchFn: f } : {};
}

function record(outcome: string): void {
  metrics
    .counter('nasven_scheduler_auth_total', 'Scheduler endpoint auth outcomes', ['outcome'])
    .inc({ outcome });
}

const DENY_BODY = { 401: 'Unauthorized', 403: 'Forbidden', 429: 'Too many requests', 503: 'Service unavailable' } as const;

function deny(c: Context, status: 401 | 403 | 429 | 503, outcome: string) {
  record(outcome);
  return c.json({ success: false, error: DENY_BODY[status] }, status);
}

function tooLarge(c: Context) {
  record('too_large');
  return c.json({ success: false, error: 'Payload too large' }, 413);
}

async function verifyOidc(c: Context) {
  const token = bearerToken(c.req.header('Authorization'));
  if (!token) return deny(c, 401, 'oidc_missing');
  const cfg = getSchedulerOidcConfig();
  const screen = screenToken(token, cfg.audience, cfg.invokerServiceAccount);
  if (screen === 'malformed') return deny(c, 401, 'oidc_malformed');
  if (screen === 'mismatch') return deny(c, 403, 'oidc_denied');
  // Reserve before the first await: the unit is taken in the same synchronous step as the check.
  if (!reserveVerifyBudget()) return deny(c, 429, 'oidc_budget_spent');
  try {
    const claims = await verifyGoogleIdToken(token, cfg.audience, verifyDeps);
    const subOk = !cfg.invokerSub || (typeof claims.sub === 'string' && CryptoEngine.safeSecretEqual(claims.sub, cfg.invokerSub));
    if (CryptoEngine.safeSecretEqual(claims.email, cfg.invokerServiceAccount) && subOk) {
      refundVerifyBudget();
      return null;
    }
  } catch (err) {
    if (err instanceof GoogleKeysUnavailable) {
      refundVerifyBudget();
      return deny(c, 503, 'oidc_jwks_unavailable');
    }
    if (err instanceof GoogleTokenMalformed) return deny(c, 401, 'oidc_malformed');
  }
  return deny(c, 403, 'oidc_denied');
}

/**
 * Builds the guard. In secret mode (explicit SCHEDULER_AUTH=secret, VPS only) the expected secret
 * comes from the callback, so each endpoint has its own: tick SCHEDULER_TICK_SECRET, reconcile
 * JOB_RECONCILE_SECRET. INTERNAL_WORKER_SECRET is never accepted. OIDC mode ignores every secret.
 */
export function createSchedulerAuth(expectedSecret: () => string) {
  return async function schedulerAuth(c: Context, next: Next) {
    if (c.req.method !== 'POST') return c.json({ success: false, error: 'Method not allowed' }, 405);

    const declared = Number(c.req.header('Content-Length') ?? 0);
    if (!Number.isInteger(declared) || declared < 0 || declared > SCHEDULER_MAX_BODY_BYTES) return tooLarge(c);

    const mode = getSchedulerAuthMode();
    if (mode === 'denied') return deny(c, 503, 'auth_mode_denied');
    if (mode === 'oidc') {
      const denied = await verifyOidc(c);
      if (denied) return denied;
    } else {
      const provided = (c.req.header('X-Internal-Secret') || '').trim();
      if (!provided) return deny(c, 401, 'secret_missing');
      if (!CryptoEngine.safeSecretEqual(provided, expectedSecret().trim())) return deny(c, 403, 'secret_denied');
    }
    record('ok');
    await next();
  };
}

/**
 * Runs after auth: reads at most SCHEDULER_MAX_BODY_BYTES of the real body (headerless,
 * chunked and false Content-Length included) and answers 413 beyond that. The bytes are handed
 * back to the request, so the handler's c.req.json() never reads more than the bound.
 */
export async function schedulerBodyGuard(c: Context, next: Next) {
  const stream = c.req.raw.body;
  if (stream) {
    const reader = stream.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > SCHEDULER_MAX_BODY_BYTES) {
        await reader.cancel().catch(() => undefined);
        return tooLarge(c);
      }
      chunks.push(value);
    }
    c.req.raw = new Request(c.req.raw, { body: Buffer.concat(chunks) });
  }
  await next();
}

export const schedulerAuthMiddleware = createSchedulerAuth(getTickSecret);
