/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Pre-auth abuse guard for the two Cloud Scheduler routes, which are exempt from the
 * global per-IP limiter (the Cloud Run client IP is UNVERIFIED, so nothing here uses it).
 *
 * - Shape and claim screening costs no crypto and no fetch, and never spends budget.
 * - Only a token that passes the screen reaches signature verification. A unit of a per-instance
 *   token bucket is reserved before the verification starts and refunded when the token is valid
 *   (or the JWKS is down), so a failed verification has spent one unit even under concurrency. An empty bucket
 *   answers 429 before any further verification, so forged-token floods cost a bounded number
 *   of RSA verifications per minute. JWKS fetches stay capped inside google-id-token.ts.
 * - Valid scheduler calls never spend budget, and user traffic on other paths cannot touch it.
 * Residual: an attacker who knows the audience and service account can still spend the
 * budget and delay a tick by up to one refill window on that instance.
 */
import jwt from 'jsonwebtoken';
import { CryptoEngine } from '../core/security/crypto';

export const SCHEDULER_TICK_PATH = '/api/v1/system/internal/cron/outbox-tick';
export const SCHEDULER_RECONCILE_PATH = '/api/v1/jobs/internal/reconcile';
export const SCHEDULER_PATHS: ReadonlySet<string> = new Set([SCHEDULER_TICK_PATH, SCHEDULER_RECONCILE_PATH]);

/** Google ID tokens are about 1 KB. Anything longer is refused before decoding. */
export const SCHEDULER_MAX_TOKEN_CHARS = 4096;
const BEARER = /^Bearer ([A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+)$/;

export const INVALID_VERIFY_BUDGET = 30;
const REFILL_WINDOW_MS = 60_000;

let tokens = INVALID_VERIFY_BUDGET;
let refilledAt = Date.now();

export function resetSchedulerGuard(): void {
  tokens = INVALID_VERIFY_BUDGET;
  refilledAt = Date.now();
}

function refill(): void {
  const now = Date.now();
  tokens = Math.min(INVALID_VERIFY_BUDGET, tokens + (Math.max(0, now - refilledAt) / REFILL_WINDOW_MS) * INVALID_VERIFY_BUDGET);
  refilledAt = now;
}

/**
 * Synchronous check-and-take: one unit is removed in the same step that grants the slot, so
 * concurrent requests can never all pass the check before any of them spends (no await between).
 */
export function reserveVerifyBudget(): boolean {
  refill();
  if (tokens < 1) return false;
  tokens -= 1;
  return true;
}

/** Gives a reserved unit back (valid token, or a JWKS outage that is not the caller's fault). */
export function refundVerifyBudget(): void {
  tokens = Math.min(INVALID_VERIFY_BUDGET, tokens + 1);
}

/** The Bearer token when the header has the exact shape and size, else null. */
export function bearerToken(header: string | undefined): string | null {
  if (!header || header.length > SCHEDULER_MAX_TOKEN_CHARS + 7) return null;
  const token = BEARER.exec(header)?.[1];
  return token && token.length <= SCHEDULER_MAX_TOKEN_CHARS ? token : null;
}

/**
 * Cheap unverified screen (decode only, no crypto, no fetch). 'malformed' is not an RS256
 * token with a key id. 'mismatch' cannot match the configured audience and service account.
 */
export function screenToken(token: string, audience: string, email: string): 'ok' | 'malformed' | 'mismatch' {
  const decoded = jwt.decode(token, { complete: true });
  const header = decoded?.header;
  if (!header || header.alg !== 'RS256' || !header.kid) return 'malformed';
  const claims = decoded.payload;
  const match =
    typeof claims === 'object' && typeof claims.exp === 'number' &&
    typeof claims.aud === 'string' && CryptoEngine.safeSecretEqual(claims.aud, audience) &&
    typeof claims.email === 'string' && CryptoEngine.safeSecretEqual(claims.email, email);
  return match ? 'ok' : 'mismatch';
}
