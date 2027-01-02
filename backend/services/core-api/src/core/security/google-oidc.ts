/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Google OIDC ID token verification for Cloud Scheduler callers, using the
 * existing jsonwebtoken dependency. RS256 only. Returns a reason code, never
 * logs or returns token contents.
 */
import crypto from 'crypto';
import jwt from 'jsonwebtoken';

export const GOOGLE_JWKS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const ISSUER = 'https://accounts.google.com';
const FETCH_TIMEOUT_MS = 3000;
const CACHE_TTL_MS = 60 * 60 * 1000;
const MIN_REFETCH_MS = 60 * 1000;
const MAX_KEYS = 20;

export type JwksFetch = (url: string, init?: { signal?: AbortSignal }) => Promise<{
  ok: boolean;
  json(): Promise<unknown>;
}>;

export type OidcResult =
  | { ok: true }
  | { ok: false; reason: 'malformed' | 'invalid' | 'denied' | 'unavailable' };

interface Jwk { kid?: string; kty?: string; alg?: string; n?: string; e?: string }

let cache: { keys: Map<string, crypto.KeyObject>; at: number } | null = null;
let lastAttemptAt = 0;
let inflight: Promise<void> | null = null;

class JwksUnavailable extends Error {}

export function resetGoogleOidcCache(): void {
  cache = null;
  lastAttemptAt = 0;
  inflight = null;
}

async function loadKeys(fetcher: JwksFetch): Promise<void> {
  let keys: Map<string, crypto.KeyObject>;
  try {
    const res = await fetcher(GOOGLE_JWKS_URL, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    if (!res.ok) throw new Error('jwks fetch failed');
    const body = (await res.json()) as { keys?: Jwk[] };
    keys = new Map();
    for (const k of (Array.isArray(body?.keys) ? body.keys : []).slice(0, MAX_KEYS)) {
      if (k?.kty !== 'RSA' || typeof k.kid !== 'string' || (k.alg && k.alg !== 'RS256')) continue;
      try {
        keys.set(k.kid, crypto.createPublicKey({ key: k as crypto.JsonWebKey, format: 'jwk' }));
      } catch { /* skip unusable key */ }
    }
  } catch {
    throw new JwksUnavailable('jwks unavailable');
  }
  if (keys.size === 0) throw new JwksUnavailable('jwks empty');
  cache = { keys, at: Date.now() };
}

/**
 * At most one outbound JWKS fetch per MIN_REFETCH_MS, whatever the cache state
 * and whether or not the last fetch succeeded (failures are negatively cached),
 * and concurrent callers share a single in-flight fetch.
 */
async function getKey(kid: string, fetcher: JwksFetch): Promise<crypto.KeyObject | null> {
  const now = Date.now();
  const fresh = cache !== null && now - cache.at < CACHE_TTL_MS;
  if (fresh) {
    const hit = cache!.keys.get(kid);
    if (hit) return hit;
  }
  if (!inflight) {
    if (now - lastAttemptAt < MIN_REFETCH_MS) {
      if (fresh) return null; // unknown kid, refetched recently
      throw new JwksUnavailable('jwks throttled'); // cold or stale, recent attempt failed
    }
    lastAttemptAt = now;
    inflight = loadKeys(fetcher).finally(() => { inflight = null; });
  }
  await inflight;
  return cache?.keys.get(kid) ?? null;
}

function safeEqual(a: string, b: string): boolean {
  const ha = crypto.createHash('sha256').update(a).digest();
  const hb = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

export async function verifyGoogleIdToken(
  token: string,
  expected: { audience: string; email: string; sub?: string },
  fetcher: JwksFetch = (url, init) => fetch(url, init)
): Promise<OidcResult> {
  if (!expected.audience || !expected.email) return { ok: false, reason: 'denied' };
  const decoded = jwt.decode(token, { complete: true });
  const header = decoded && typeof decoded === 'object' ? decoded.header : null;
  if (!header || header.alg !== 'RS256' || typeof header.kid !== 'string') {
    return { ok: false, reason: 'malformed' };
  }
  let key: crypto.KeyObject | null;
  try {
    key = await getKey(header.kid, fetcher);
  } catch {
    return { ok: false, reason: 'unavailable' };
  }
  if (!key) return { ok: false, reason: 'invalid' };
  try {
    const claims = jwt.verify(token, key, {
      algorithms: ['RS256'],
      issuer: ISSUER,
      audience: expected.audience,
      clockTolerance: 30,
    }) as jwt.JwtPayload;
    if (typeof claims.exp !== 'number') return { ok: false, reason: 'invalid' };
    const email = typeof claims.email === 'string' ? claims.email : '';
    if (claims.email_verified !== true || !email || !safeEqual(email, expected.email)) {
      return { ok: false, reason: 'invalid' };
    }
    // Optional: the service account's unique id survives only while the account does,
    // so a deleted and recreated account with the same email is refused.
    if (expected.sub && (typeof claims.sub !== 'string' || !safeEqual(claims.sub, expected.sub))) {
      return { ok: false, reason: 'invalid' };
    }
    return { ok: true };
  } catch {
    return { ok: false, reason: 'invalid' };
  }
}
