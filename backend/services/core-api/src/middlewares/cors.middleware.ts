/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Production CORS Security Middleware
 * Whitelists official company domains, cloud previews & B2B API key consumers.
 */

import { Context, Next } from 'hono';

export async function corsMiddleware(c: Context, next: Next) {
  const origin = c.req.header('Origin');

  // Handle non-browser or same-origin requests
  if (!origin) {
    return next();
  }

  const isAllowed = isOriginPermitted(origin);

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
    // Preserve context headers on 204 preflight response
    return c.body(null, 204);
  }

  return next();
}

function isOriginPermitted(origin: string): boolean {
  // 1. Always allow localhost and loopback ports
  if (
    origin.startsWith('http://localhost:') ||
    origin === 'http://localhost' ||
    origin.startsWith('http://127.0.0.1:') ||
    origin === 'http://127.0.0.1'
  ) {
    return true;
  }

  // NOTE (security review M1): there is deliberately NO "x-api-key present"
  // bypass here. The header used to grant any origin credentialed CORS without
  // the key ever being validated. B2B consumers are validated by
  // /api/v1/integrations/verify-key and must be listed in ALLOWED_ORIGINS.

  try {
    const url = new URL(origin);
    const host = url.hostname.toLowerCase();

    // 3. Official Corporate & Product Domains
    if (
      host === 'nasven.com' ||
      host.endsWith('.nasven.com') ||
      host === 'navasanganakah.com' ||
      host.endsWith('.navasanganakah.com') ||
      host === 'yagyaashram.com' ||
      host.endsWith('.yagyaashram.com')
    ) {
      return true;
    }

    // 4. Cloud previews (.run.app / .googleusercontent.com) are NOT trusted in
    // production: any anonymous user can deploy a free service there and would
    // otherwise inherit credentialed CORS (review M1). Add explicit hosts to
    // ALLOWED_ORIGINS for preview deployments instead.

    // 5. Configured ALLOWED_ORIGINS env list
    const envOrigins = process.env.ALLOWED_ORIGINS?.split(',').map((o) => o.trim()) || [];
    for (const entry of envOrigins) {
      if (!entry) continue;
      // A bare '*' is never honoured: credentials + wildcard is invalid CORS
      // and it silently turned the allowlist off.
      if (entry === origin) return true;
      if (entry.startsWith('https://*.') && host.endsWith(entry.replace('https://*.', '.'))) {
        return true;
      }
    }

    return false;
  } catch {
    return false;
  }
}

