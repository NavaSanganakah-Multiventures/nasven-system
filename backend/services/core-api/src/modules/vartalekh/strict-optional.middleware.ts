/**
 * NASVEN VartaLekh strict-optional auth (B1 fix).
 *
 * Public routes that may *optionally* know the caller (e.g. draft preview
 * on GET /posts/:idOrSlug) must never trust an expired/revoked token: the
 * shared optionalAuthMiddleware uses verifyAccessTokenAllowExpired, which
 * would let a stale token preview drafts. Here the token is verified with
 * the same strict helpers as authMiddleware (verifyAccessToken +
 * checkUserSession). Any failure simply continues ANONYMOUS — this
 * middleware never rejects, because the routes it guards are public.
 */

import { Context, Next } from 'hono';
import { readAccessToken } from '../../middlewares/auth.middleware';
import { checkUserSession } from '../../middlewares/session-guard';
import { CryptoEngine } from '../../core/security/crypto';

export async function strictOptionalAuthMiddleware(c: Context, next: Next) {
  const token = readAccessToken(c);
  if (token) {
    try {
      const payload = CryptoEngine.verifyAccessToken(token);
      const session = await checkUserSession(payload);
      if (session.ok) {
        c.set('user', { ...payload, token });
      }
      // Revoked/expired session: fall through anonymous, no identity.
    } catch {
      // Expired or invalid token on a public route: anonymous, never reject.
    }
  }
  await next();
}
