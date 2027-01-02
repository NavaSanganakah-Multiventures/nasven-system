/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Minimal Google ID token verifier (RS256 against Google's published JWKS).
 *
 * The single verifier in Core: worker -> Core callback (jobs.callback-auth.ts) and
 * Cloud Scheduler ticks (scheduler-auth.middleware.ts) both use it. Checks: RS256 only,
 * signature, issuer, exact audience, required exp, verified email. The caller compares
 * the email (and optionally sub) with its allowed account.
 * Key fetches are bounded: one shared in-flight fetch, at most one attempt per
 * REFETCH_MIN_MS (failures count too), at most MAX_KEYS keys, stale keys never served.
 */
import { createPublicKey, type KeyObject } from 'node:crypto';
import jwt from 'jsonwebtoken';

const JWKS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];
const CACHE_MS = 60 * 60 * 1000;
const FETCH_TIMEOUT_MS = 5_000;
/** An unknown kid refetches the keys, but at most once per this interval (a forged kid cannot drive fetches). */
const REFETCH_MIN_MS = 60 * 1000;
const MAX_KEYS = 20;

export interface GoogleIdClaims { email: string; email_verified: true; aud: string; iss: string; sub?: string }
export interface GoogleVerifyDeps { fetchFn?: typeof fetch; now?: () => number }

/** Google's signing keys could not be fetched: transient, the caller may retry. */
export class GoogleKeysUnavailable extends Error {}
/** The token is not a Google RS256 token with a key id (nothing was fetched or verified). */
export class GoogleTokenMalformed extends Error {}

let cache: { keys: Map<string, KeyObject>; at: number } | null = null;
let lastAttemptAt = -Infinity;
let inflight: Promise<void> | null = null;

export function resetGoogleKeyCache(): void {
  cache = null;
  lastAttemptAt = -Infinity;
  inflight = null;
}

async function loadKeys(fetchFn: typeof fetch, now: number): Promise<void> {
  const keys = new Map<string, KeyObject>();
  try {
    const res = await fetchFn(JWKS_URL, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    if (!res.ok) throw new Error(`jwks HTTP ${res.status}`);
    const body = (await res.json()) as { keys?: Array<Record<string, string>> };
    for (const jwk of (Array.isArray(body?.keys) ? body.keys : []).slice(0, MAX_KEYS)) {
      if (!jwk?.kid || jwk.kty !== 'RSA' || (jwk.alg && jwk.alg !== 'RS256')) continue;
      try { keys.set(jwk.kid, createPublicKey({ key: jwk as any, format: 'jwk' })); } catch { /* skip unusable key */ }
    }
  } catch (err: any) {
    throw new GoogleKeysUnavailable(String(err?.message));
  }
  if (keys.size === 0) throw new GoogleKeysUnavailable('jwks empty');
  cache = { keys, at: now };
}

/**
 * Cached key for a kid. A fetch happens only when the cache is stale, or the kid is unknown
 * while the last attempt is older than REFETCH_MIN_MS (Google rotated keys). A forged kid can
 * therefore drive at most one fetch per window, and concurrent callers share one fetch.
 */
async function getKey(kid: string, fetchFn: typeof fetch, now: number): Promise<KeyObject | undefined> {
  const fresh = cache !== null && now - cache.at < CACHE_MS;
  const hit = fresh ? cache!.keys.get(kid) : undefined;
  if (hit) return hit;
  if (!inflight) {
    if (now - lastAttemptAt < REFETCH_MIN_MS) {
      if (fresh) return undefined;
      throw new GoogleKeysUnavailable('jwks throttled');
    }
    lastAttemptAt = now;
    inflight = loadKeys(fetchFn, now).finally(() => { inflight = null; });
  }
  await inflight;
  return cache?.keys.get(kid);
}

/** Returns the claims of a valid token, or throws. */
export async function verifyGoogleIdToken(token: string, audience: string, deps: GoogleVerifyDeps = {}): Promise<GoogleIdClaims> {
  const fetchFn = deps.fetchFn ?? fetch;
  const now = deps.now ?? Date.now;
  if (!audience) throw new Error('audience not configured');
  const header = jwt.decode(token, { complete: true })?.header;
  if (!header || header.alg !== 'RS256' || !header.kid) throw new GoogleTokenMalformed('unsupported token header');
  const key = await getKey(header.kid, fetchFn, now());
  if (!key) throw new Error('unknown signing key');
  const claims = jwt.verify(token, key, {
    algorithms: ['RS256'], audience, issuer: ISSUERS as [string, string], clockTimestamp: Math.floor(now() / 1000),
  }) as Record<string, unknown>;
  if (typeof claims.exp !== 'number') throw new Error('exp required');
  if (claims.email_verified !== true || typeof claims.email !== 'string') throw new Error('email not verified');
  return claims as unknown as GoogleIdClaims;
}
