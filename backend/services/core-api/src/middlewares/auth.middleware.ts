/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * In-House Authentication Middleware
 * Enforces JWT Access Token validation and 2-Hour Inactivity Session Expiry.
 *
 * Security review H3/M6:
 *  - Accepts the HttpOnly `nasven_access_token` cookie when no Authorization
 *    header is present, so frontends never need to keep a token in JS storage.
 *  - A token WITHOUT a sessionId is rejected on protected routes: session
 *    revocation (logout, password reset, revoke-others) only works when every
 *    token is bound to a user_sessions row.
 */

import { Context, Next } from 'hono';
import { CryptoEngine, TokenPayload } from '../core/security/crypto';
import { db } from '../core/db/pool';

export interface AuthenticatedUser extends TokenPayload {
  token: string;
}

const INACTIVITY_TIMEOUT_MS = 2 * 60 * 60 * 1000; // 2 hours
const ACTIVITY_THROTTLE_MS = 60 * 1000; // 1 minute throttled DB update
const ACCESS_COOKIE = 'nasven_access_token';

function readCookie(c: Context, name: string): string | null {
  const header = c.req.header('cookie') || '';
  const match = header.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return match ? decodeURIComponent(match[1].trim()) : null;
}

function extractToken(c: Context): string | null {
  const authHeader = c.req.header('Authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice('Bearer '.length).trim();
    if (bearer.length > 0 && bearer !== 'null' && bearer !== 'undefined') return bearer;
  }
  return readCookie(c, ACCESS_COOKIE);
}

export async function authMiddleware(c: Context, next: Next) {
  const token = extractToken(c);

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

    // Every protected request must map to a live session row.
    if (!payload.sessionId) {
      return c.json(
        {
          success: false,
          error: {
            code: 'SESSION_REQUIRED',
            message: 'Token is not bound to a session. Please log in again.',
          },
        },
        401
      );
    }

    // Enforce 2-Hour Inactivity Session Window
    const sessionRes = await db.query(
      `SELECT last_active_at, expires_at FROM user_sessions WHERE id = $1`,
      [payload.sessionId]
    );

    if (sessionRes.rows.length === 0) {
      return c.json(
        {
          success: false,
          error: {
            code: 'SESSION_REVOKED',
            message: 'Session has been revoked or expired. Please log in again.',
          },
        },
        401
      );
    }

    const { last_active_at, expires_at } = sessionRes.rows[0];
    const now = Date.now();
    const lastActiveTime = new Date(last_active_at).getTime();

    if (now - lastActiveTime > INACTIVITY_TIMEOUT_MS || new Date(expires_at).getTime() < now) {
      db.query(`DELETE FROM user_sessions WHERE id = $1`, [payload.sessionId]).catch(() => {});
      return c.json(
        {
          success: false,
          error: {
            code: 'SESSION_INACTIVE_EXPIRED',
            message: 'Auth token has expired due to 2 hours of inactivity. Please log in again.',
          },
        },
        401
      );
    }

    // Slide inactivity window: update last_active_at if more than 1 minute has elapsed
    if (now - lastActiveTime > ACTIVITY_THROTTLE_MS) {
      db.query(
        `UPDATE user_sessions
         SET last_active_at = CURRENT_TIMESTAMP,
             expires_at = CURRENT_TIMESTAMP + INTERVAL '2 hours'
         WHERE id = $1`,
        [payload.sessionId]
      ).catch(() => {});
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
