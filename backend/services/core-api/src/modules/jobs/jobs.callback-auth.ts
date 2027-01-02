/**
 * Authentication of the worker's claim and callback requests.
 *
 * Two independent checks:
 *  1. Identity (iam mode): a Google ID token for the worker runtime service
 *     account with this Core service URL as audience. Secret mode (VPS direct
 *     path) has no Google identity and skips this check.
 *  2. Application proof, always: X-Callback-Signature = HMAC-SHA256 over
 *     jobId, claim token and the SHA-256 of the raw body. It binds the request to
 *     one job and one claim, and the shared key never travels on the wire.
 * Any failure rejects. Nothing here logs tokens, signatures or bodies.
 */
import { createHash, createHmac } from 'node:crypto';
import type { Context } from 'hono';
import { env } from '../../core/config/env';
import { getCallbackAuthConfig } from '../../core/config/env.jobs';
import { CryptoEngine } from '../../core/security/crypto';
import { GoogleKeysUnavailable, verifyGoogleIdToken, type GoogleIdClaims } from '../../core/security/google-id-token';

export const SIGNATURE_HEADER = 'X-Callback-Signature';

export function signCallback(secret: string, jobId: string, claimToken: string, rawBody: string): string {
  const bodyHash = createHash('sha256').update(rawBody, 'utf8').digest('hex');
  return createHmac('sha256', secret).update(`${jobId}\n${claimToken}\n${bodyHash}`).digest('hex');
}

export interface AuthDeps { verifyToken?: (token: string, audience: string) => Promise<GoogleIdClaims> }
export interface AuthFailure { status: 401 | 403 | 503; code: string }

/** Returns null when the request is authentic. */
export async function authenticateWorker(
  c: Context, rawBody: string, jobId: string, claimToken: string, deps: AuthDeps = {}
): Promise<AuthFailure | null> {
  const cfg = getCallbackAuthConfig();
  if (cfg.mode === 'iam') {
    if (!cfg.audience || !cfg.workerServiceAccount) {
      console.error('[JOBS] callback iam mode needs JOB_CALLBACK_AUDIENCE and JOB_CALLBACK_WORKER_SA');
      return { status: 403, code: 'CALLBACK_AUTH_NOT_CONFIGURED' };
    }
    const [scheme, token] = (c.req.header('Authorization') || '').split(' ');
    if (scheme?.toLowerCase() !== 'bearer' || !token) return { status: 401, code: 'ID_TOKEN_REQUIRED' };
    try {
      const claims = await (deps.verifyToken ?? verifyGoogleIdToken)(token, cfg.audience);
      if (!CryptoEngine.safeSecretEqual(claims.email, cfg.workerServiceAccount)) {
        return { status: 403, code: 'CALLER_NOT_ALLOWED' };
      }
    } catch (err: any) {
      // A JWKS fetch failure is transient: 503 lets the worker retry. Anything else is a bad token.
      if (err instanceof GoogleKeysUnavailable) return { status: 503, code: 'VERIFIER_UNAVAILABLE' };
      return { status: 401, code: 'ID_TOKEN_INVALID' };
    }
  }
  const key = cfg.secret || env.INTERNAL_WORKER_SECRET;
  const supplied = c.req.header(SIGNATURE_HEADER);
  if (!supplied || !CryptoEngine.safeSecretEqual(supplied, signCallback(key, jobId, claimToken, rawBody))) {
    return { status: 403, code: 'BAD_SIGNATURE' };
  }
  return null;
}
