/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Minimal Google ID token verifier (RS256 against Google's published JWKS).
 *
 * Used for the worker -> Core callback. PR #978 carries its own google-oidc.ts;
 * after the two branches meet, that file must be replaced by (or delegate to) this
 * one so Core has a single verifier. Checks: signature, issuer, audience,
 * expiry, verified email. The caller compares the email with its allowed account.
 */
import { createPublicKey, type KeyObject } from 'node:crypto';
import jwt from 'jsonwebtoken';

const JWKS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];
const CACHE_MS = 60 * 60 * 1000;
const FETCH_TIMEOUT_MS = 5_000;
/** An unknown kid refetches the keys, but at most once per this interval (a forged kid cannot drive fetches). */
const REFETCH_MIN_MS = 60 * 1000;

export interface GoogleIdClaims { email: string; email_verified: true; aud: string; iss: string }
export interface GoogleVerifyDeps { fetchFn?: typeof fetch; now?: () => number }

/** Google's signing keys could not be fetched: transient, the caller may retry. */
export class GoogleKeysUnavailable extends Error {}

let cache: { keys: Map<string, KeyObject>; at: number } | null = null;

export function resetGoogleKeyCache(): void {
  cache = null;
}

async function loadKeys(fetchFn: typeof fetch, now: number, force = false): Promise<Map<string, KeyObject>> {
  if (cache && now - cache.at < (force ? REFETCH_MIN_MS : CACHE_MS)) return cache.keys;
  let body: { keys?: Array<Record<string, string>> };
  try {
    const res = await fetchFn(JWKS_URL, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    if (!res.ok) throw new Error(`jwks HTTP ${res.status}`);
    body = (await res.json()) as typeof body;
  } catch (err: any) {
    throw new GoogleKeysUnavailable(String(err?.message));
  }
  const keys = new Map<string, KeyObject>();
  for (const jwk of body.keys ?? []) {
    if (jwk.kid && jwk.kty === 'RSA') keys.set(jwk.kid, createPublicKey({ key: jwk as any, format: 'jwk' }));
  }
  cache = { keys, at: now };
  return keys;
}

/** Returns the claims of a valid token, or throws. */
export async function verifyGoogleIdToken(token: string, audience: string, deps: GoogleVerifyDeps = {}): Promise<GoogleIdClaims> {
  const fetchFn = deps.fetchFn ?? fetch;
  const now = deps.now ?? Date.now;
  const header = jwt.decode(token, { complete: true })?.header;
  if (!header || header.alg !== 'RS256' || !header.kid) throw new Error('unsupported token header');
  let key = (await loadKeys(fetchFn, now())).get(header.kid);
  // Google rotated its keys inside the cache window: refetch once (rate limited by REFETCH_MIN_MS).
  if (!key) key = (await loadKeys(fetchFn, now(), true)).get(header.kid);
  if (!key) throw new Error('unknown signing key');
  const claims = jwt.verify(token, key, {
    algorithms: ['RS256'], audience, issuer: ISSUERS as [string, string], clockTimestamp: Math.floor(now() / 1000),
  }) as Record<string, unknown>;
  if (claims.email_verified !== true || typeof claims.email !== 'string') throw new Error('email not verified');
  return claims as unknown as GoogleIdClaims;
}
