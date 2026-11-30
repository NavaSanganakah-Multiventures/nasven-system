/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * In-House Authentication Middleware
 * Enforces JWT Access Token validation and 2-Hour Inactivity Session Expiry.
 */

import { Context, Next } from 'hono';
import { CryptoEngine, TokenPayload } from '../core/security/crypto';
import { db } from '../core/db/pool';
import { touchUserSession } from '../modules/auth/org-resolution.helper';

export interface AuthenticatedUser extends TokenPayload {
  token: string;
}

const INACTIVITY_TIMEOUT_MS = 2 * 60 * 60 * 1000; // 2 hours
const ACTIVITY_THROTTLE_MS = 60 * 1000; // 1 minute throttled DB update

export async function authMiddleware(c: Context, next: Next) {
  const authHeader = c.req.header('Authorization');

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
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

  const token = authHeader.split(' ')[1];

  try {
    const payload = CryptoEngine.verifyAccessToken(token);

    // Enforce 2-Hour Inactivity Session Window when sessionId is present
    if (payload.sessionId) {
      let sessionRes;
      try {
        sessionRes = await db.query(
          `SELECT last_active_at, expires_at FROM user_sessions WHERE id = $1`,
          [payload.sessionId]
        );
      } catch (err: any) {
        if (err?.message?.includes('last_active_at')) {
          sessionRes = await db.query(
            `SELECT created_at AS last_active_at, expires_at FROM user_sessions WHERE id = $1`,
            [payload.sessionId]
          );
        } else {
          throw err;
        }
      }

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
      const lastActiveTime = new Date(last_active_at || expires_at).getTime();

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
        touchUserSession(payload.sessionId).catch(() => {});
      }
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
