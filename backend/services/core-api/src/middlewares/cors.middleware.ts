/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Production CORS Security Middleware
 * Whitelists official company domains, cloud previews & B2B API key consumers.
 *
 * Two different trust levels exist and must never be mixed up:
 *
 *  - `credentialed` — the Origin is one of OUR domains (or loopback). The browser
 *    may attach cookies, so `Access-Control-Allow-Credentials: true` is sent.
 *  - `api-key` — the caller announced an `x-api-key` credential. Any origin may
 *    do that, because a key is an explicit credential that the page itself
 *    holds; it says nothing about the origin being trustworthy. Cookies are
 *    therefore NOT allowed on this path. Before this split, sending a junk
 *    `x-api-key` header from any site was enough to receive
 *    `Access-Control-Allow-Credentials: true`, which let a hostile page read
 *    authenticated API responses with the visitor's SSO cookie attached.
 */

import { Context, Next } from 'hono';

type OriginVerdict = 'credentialed' | 'api-key' | 'deny';

export async function corsMiddleware(c: Context, next: Next) {
  const origin = c.req.header('Origin');

  // Handle non-browser or same-origin requests
  if (!origin) {
    return next();
  }

  const verdict = classifyOrigin(origin, c);

  if (verdict === 'deny') {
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
  // Cookies only travel for origins we control. An API key is a bearer-style
  // credential carried by the page, so it never implies cookie trust.
  if (verdict === 'credentialed') {
    c.header('Access-Control-Allow-Credentials', 'true');
  }
  c.header('Access-Control-Max-Age', '86400');
  c.header('Vary', 'Origin');

  if (c.req.method === 'OPTIONS') {
    // Preserve context headers on 204 preflight response
    return c.body(null, 204);
  }

  return next();
}

function classifyOrigin(origin: string, c: Context): OriginVerdict {
  if (isTrustedOrigin(origin, c)) return 'credentialed';

  // API Key consumers (Astrology B2B & Public API integrations) may call from
  // any origin, but without cookie trust (see the header comment).
  const apiKey = c.req.header('x-api-key');
  const reqHeaders = c.req.header('Access-Control-Request-Headers') || '';
  if (apiKey || reqHeaders.toLowerCase().includes('x-api-key')) {
    return 'api-key';
  }

  return 'deny';
}

/** Origins we control: loopback, official domains, previews, ALLOWED_ORIGINS. */
function isTrustedOrigin(origin: string, c: Context): boolean {
  // 1. Always allow localhost and loopback ports
  if (
    origin.startsWith('http://localhost:') ||
    origin === 'http://localhost' ||
    origin.startsWith('http://127.0.0.1:') ||
    origin === 'http://127.0.0.1'
  ) {
    return true;
  }

  try {
    const url = new URL(origin);
    const host = url.hostname.toLowerCase();

    // 2. Official Corporate & Product Domains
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

    // 3. Cloud Previews (Google Cloud Run & AI Studio Web Preview)
    if (
      host.endsWith('.run.app') ||
      host.endsWith('.googleusercontent.com') ||
      host.endsWith('.usercontent.goog')
    ) {
      return true;
    }

    // 3b. Cloudflare Worker Previews of our own apps (Rule 05 §4.3), served
    // under the account's workers.dev subdomain — never the production domain.
    if (host.endsWith('.nasven.workers.dev')) {
      return true;
    }

    // 4. Configured ALLOWED_ORIGINS env list
    const envOrigins = process.env.ALLOWED_ORIGINS?.split(',').map((o) => o.trim()) || [];
    for (const entry of envOrigins) {
      if (!entry) continue;
      if (entry === origin || entry === '*' || (entry.startsWith('https://*.') && host.endsWith(entry.replace('https://*.', '.')))) {
        return true;
      }
    }

    return false;
  } catch {
    return false;
  }
}
