/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * In-House Authentication Middleware
 * Enforces JWT Access Token validation and populates security context.
 */

import { Context, Next } from 'hono';
import { CryptoEngine, TokenPayload } from '../core/security/crypto';

export interface AuthenticatedUser extends TokenPayload {
  token: string;
}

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
            ? 'Access token has expired. Please refresh using your refresh token.'
            : 'Access token is invalid or corrupted.',
        },
      },
      401
    );
  }
}
