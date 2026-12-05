/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * In-House Authentication Middleware
 * Enforces JWT Access Token validation and 2-Hour Inactivity Session Expiry.
 *
 * Accepts the token from `Authorization: Bearer` first, then from the universal
 * SSO cookie (`nasven_access_token`, Domain=.nasven.com). Rule 02 §5.4 promises
 * zero-click cross-subdomain SSO through that cookie; before this the cookie was
 * written by every login and read by no API route.
 */

import { Context, Next } from 'hono';
import { CryptoEngine, TokenPayload } from '../core/security/crypto';
import { checkUserSession } from './session-guard';

export interface AuthenticatedUser extends TokenPayload {
  token: string;
}

function cookieValue(c: Context, name: string): string | null {
  const cookie = c.req.header('cookie') || '';
  const match = cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  if (!match) return null;
  try {
    return decodeURIComponent(match[1].trim());
  } catch {
    return match[1].trim();
  }
}

/** Bearer header first; the SSO cookie is the cross-app fallback. */
export function readAccessToken(c: Context): string | null {
  const authHeader = c.req.header('Authorization');
  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  return cookieValue(c, 'nasven_access_token');
}

export async function authMiddleware(c: Context, next: Next) {
  const token = readAccessToken(c);

  if (!token) {
    return c.json(
      {
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Missing or malformed Authorization header with Bearer token',
        },
      },
      401
    );
  }

  try {
    const payload = CryptoEngine.verifyAccessToken(token);

    const session = await checkUserSession(payload);
    if (!session.ok) {
      return c.json(
        { success: false, error: { code: session.code, message: session.message } },
        session.status
      );
    }

    c.set('user', { ...payload, token });
    await next();
  } catch (error: any) {
    const isExpired = error.name === 'TokenExpiredError';
    return c.json(
      {
        success: false,
        error: {
          code: isExpired ? 'TOKEN_EXPIRED' : 'INVALID_TOKEN',
          message: isExpired
            ? 'Access token has expired due to inactivity or timeout. Please log in again.'
            : 'Access token is invalid or corrupted.',
        },
      },
      401
    );
  }
}

/**
 * Sets `user` when a validly-signed token is present, but never rejects.
 * Logout needs the identity even when the access token has already expired:
 * deleting the session is exactly what that request is for.
 */
export async function optionalAuthMiddleware(c: Context, next: Next) {
  const token = readAccessToken(c);
  if (token) {
    try {
      const payload = CryptoEngine.verifyAccessTokenAllowExpired(token);
      c.set('user', { ...payload, token });
    } catch {
      // A forged or malformed token simply has no identity to log out.
    }
  }
  await next();
}
