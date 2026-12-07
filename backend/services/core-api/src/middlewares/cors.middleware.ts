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

  const isAllowed = isOriginPermitted(origin, c);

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

function isOriginPermitted(origin: string, c: Context): boolean {
  // 1. Always allow localhost and loopback ports
  if (
    origin.startsWith('http://localhost:') ||
    origin === 'http://localhost' ||
    origin.startsWith('http://127.0.0.1:') ||
    origin === 'http://127.0.0.1'
  ) {
    return true;
  }

  // 2. Allow API Key consumers (Astrology B2B & Public API integrations)
  const apiKey = c.req.header('x-api-key');
  const reqHeaders = c.req.header('Access-Control-Request-Headers') || '';
  if (apiKey || reqHeaders.toLowerCase().includes('x-api-key')) {
    return true;
  }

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
      host.endsWith('.yagyaashram.com') ||
      // Acharya PDT official site (same organisation): its booking page uses
      // the shared consultation API and writes to astrology_appointments.
      host === 'acharypdt.com' ||
      host.endsWith('.acharypdt.com')
    ) {
      return true;
    }

    // 4. Cloud Previews (Google Cloud Run & AI Studio Web Preview)
    if (
      host.endsWith('.run.app') ||
      host.endsWith('.googleusercontent.com') ||
      host.endsWith('.usercontent.goog')
    ) {
      return true;
    }

    // 4b. Cloudflare Worker Previews of our own apps (Rule 05 §4.3), served
    // under the account's workers.dev subdomain — never the production domain.
    if (host.endsWith('.nasven.workers.dev')) {
      return true;
    }

    // 5. Configured ALLOWED_ORIGINS env list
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

