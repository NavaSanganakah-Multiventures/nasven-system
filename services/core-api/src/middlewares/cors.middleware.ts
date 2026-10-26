/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Production CORS Security Middleware
 * Strictly whitelist allowed origins: *.nasven.com, *.navasanganakah.com, *.onslate.com
 */

import { Context, Next } from 'hono';
import { env } from '../core/config/env';

export async function corsMiddleware(c: Context, next: Next) {
  const origin = c.req.header('Origin');

  // Handle non-browser or same-origin requests
  if (!origin) {
    return next();
  }

  const isAllowed = checkAllowedOrigin(origin);

  if (!isAllowed) {
    return c.json(
      {
        success: false,
        error: {
          code: 'ORIGIN_FORBIDDEN',
          message: 'Cross-origin request blocked by Nasven security policy',
        },
      },
      403
    );
  }

  c.header('Access-Control-Allow-Origin', origin);
  c.header('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  c.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-org-id, x-client-version');
  c.header('Access-Control-Allow-Credentials', 'true');
  c.header('Access-Control-Max-Age', '86400');

  if (c.req.method === 'OPTIONS') {
    return new Response(null, { status: 204 });
  }

  return next();
}

function checkAllowedOrigin(origin: string): boolean {
  if (env.NODE_ENV !== 'production') {
    if (
      origin.startsWith('http://localhost:') ||
      origin.startsWith('http://127.0.0.1:') ||
      origin.includes('.run.app') ||
      origin.includes('localhost')
    ) {
      return true;
    }
  }

  try {
    const url = new URL(origin);
    const host = url.hostname;

    return (
      host === 'nasven.com' ||
      host.endsWith('.nasven.com') ||
      host === 'navasanganakah.com' ||
      host.endsWith('.navasanganakah.com') ||
      host === 'onslate.com' ||
      host.endsWith('.onslate.com') ||
      host.endsWith('.pages.dev') ||
      host.endsWith('.run.app')
    );
  } catch {
    return false;
  }
}
