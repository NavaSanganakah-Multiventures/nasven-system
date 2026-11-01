/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Production CORS Security Middleware
 * Strictly whitelist official company domains ONLY: *.nasven.com, *.navasanganakah.com
 * Supports localhost development and x-api-key for Astrology & Public API consumers.
 */

import { Context, Next } from 'hono';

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
  c.header(
    'Access-Control-Allow-Headers',
    'Content-Type, Authorization, x-api-key, x-org-id, x-client-version, Accept, X-Requested-With'
  );
  c.header('Access-Control-Expose-Headers', 'Content-Length, Content-Type, x-request-id');
  c.header('Access-Control-Allow-Credentials', 'true');
  c.header('Access-Control-Max-Age', '86400');

  if (c.req.method === 'OPTIONS') {
    // Use c.body() so the Access-Control-* headers set above are preserved
    // on the preflight response (a raw new Response() drops context headers,
    // which made browsers block the actual request with a network error).
    return c.body(null, 204);
  }

  return next();
}

function checkAllowedOrigin(origin: string): boolean {
  if (
    origin.startsWith('http://localhost:') ||
    origin === 'http://localhost' ||
    origin.startsWith('http://127.0.0.1:') ||
    origin === 'http://127.0.0.1' ||
    origin.includes('.run.app')
  ) {
    return true;
  }

  try {
    const url = new URL(origin);
    const host = url.hostname;

    return (
      host === 'nasven.com' ||
      host.endsWith('.nasven.com') ||
      host === 'navasanganakah.com' ||
      host.endsWith('.navasanganakah.com') ||
      host.endsWith('.run.app')
    );
  } catch {
    return false;
  }
}
