/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Production CORS Security Middleware
 * Whitelists official company domains, cloud previews & B2B API key consumers.
 */

import { Context, Next } from 'hono';
import { env } from '../core/config/env';

type CorsAccess = { permitted: false } | { permitted: true; allowCredentials: boolean };

export async function corsMiddleware(c: Context, next: Next) {
  const origin = c.req.header('Origin');

  // Handle non-browser or same-origin requests
  if (!origin) {
    return next();
  }

  const access = evaluateOrigin(origin, c);

  if (!access.permitted) {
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
  const mergeVaryOrigin = () => {
    const existingVary = c.res.headers.get('Vary');
    c.header('Vary', existingVary ? (existingVary.includes('Origin') ? existingVary : `${existingVary}, Origin`) : 'Origin');
  };
  mergeVaryOrigin();
  c.header('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  c.header(
    'Access-Control-Allow-Headers',
    // Device/context headers (#586) must be listed here: browsers reject the
    // preflight when a requested header is absent, which breaks login on web
    // while the Flutter app (no CORS) keeps working. x-nasven-source is sent
    // by the astrology web client the same way.
    'Content-Type, Authorization, x-api-key, x-org-id, x-client-version, Accept, X-Requested-With, x-integration-key, x-device-id, x-client-platform, x-device-name, x-nasven-source'
  );
  c.header('Access-Control-Expose-Headers', 'Content-Length, Content-Type, x-request-id');
  if (access.allowCredentials) {
    c.header('Access-Control-Allow-Credentials', 'true');
  }
  c.header('Access-Control-Max-Age', '86400');

  if (c.req.method === 'OPTIONS') {
    return c.body(null, 204);
  }

  await next();
  // Re-merge after downstream handlers ran: a handler-set Vary must not
  // silently drop the Origin token this reflection depends on.
  mergeVaryOrigin();
}

function evaluateOrigin(origin: string, c: Context): CorsAccess {
  // Credentialed dev allowances require an EXPLICIT non-production NODE_ENV.
  // env.NODE_ENV defaults to 'development' when unset, so `!== 'production'`
  // would fail open on a production deploy that forgot to set NODE_ENV;
  // IS_DEV_LIKE_ENV (raw-env based, see core/config/env.ts) fails closed.
  const devLikeEnv = env.IS_DEV_LIKE_ENV;

  // 1. Loopback origins are for local development only. In production a
  // localhost page must not receive credentialed CORS approval.
  if (
    devLikeEnv &&
    (
      origin.startsWith('http://localhost:') ||
      origin === 'http://localhost' ||
      origin.startsWith('http://127.0.0.1:') ||
      origin === 'http://127.0.0.1'
    )
  ) {
    return { permitted: true, allowCredentials: true };
  }

  try {
    const url = new URL(origin);
    const host = url.hostname.toLowerCase();
    const isHttps = url.protocol === 'https:';

    // 0. Retired dheetantra.* hosts — DNS was removed (NXDOMAIN); never allow,
    //    even via the wildcard rules below or a stale ALLOWED_ORIGINS entry.
    if (host === 'dheetantra.nasven.com' || host === 'dheetantra.navasanganakah.com') {
      return { permitted: false };
    }

    // 2. Official Corporate & Product Domains
    if (
      isHttps &&
      (host === 'nasven.com' ||
        host.endsWith('.nasven.com') ||
        host === 'navasanganakah.com' ||
        host.endsWith('.navasanganakah.com') ||
        host === 'yagyaashram.com' ||
        host.endsWith('.yagyaashram.com') ||
        host === 'acharypdt.com' ||
        host.endsWith('.acharypdt.com') ||
        host === 'vartalekh.in' ||
        host.endsWith('.vartalekh.in'))
    ) {
      return { permitted: true, allowCredentials: true };
    }

    // 3. Cloud Previews (dev/staging only for credentials; production never reflects arbitrary *.run.app)
    if (
      devLikeEnv &&
      isHttps &&
      (host.endsWith('.run.app') ||
        host.endsWith('.googleusercontent.com') ||
        host.endsWith('.usercontent.goog'))
    ) {
      return { permitted: true, allowCredentials: true };
    }

    // 4. Cloudflare Worker Previews of our own apps (Rule 05 §4.3)
    if (isHttps && host.endsWith('.nasven.workers.dev')) {
      return { permitted: true, allowCredentials: true };
    }

    // 5. Configured ALLOWED_ORIGINS env list
    const envOrigins = process.env.ALLOWED_ORIGINS?.split(',').map((o) => o.trim()) || [];
    for (const entry of envOrigins) {
      if (!entry) continue;
      if (
        entry === origin ||
        (entry.startsWith('https://*.') &&
          isHttps &&
          host.endsWith(entry.replace('https://*.', '.')))
      ) {
        return { permitted: true, allowCredentials: true };
      }
    }

    // 6. B2B API-key consumers may call from arbitrary origins, NEVER with cookies/credentials
    const apiKey = c.req.header('x-api-key');
    const reqHeaders = c.req.header('Access-Control-Request-Headers') || '';
    if (apiKey || reqHeaders.toLowerCase().includes('x-api-key')) {
      return { permitted: true, allowCredentials: false };
    }

    return { permitted: false };
  } catch {
    return { permitted: false };
  }
}

