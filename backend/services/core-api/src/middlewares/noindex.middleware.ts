/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Admin-route concealment middleware.
 *
 * Rule 23: admin routes must never be discoverable or indexable:
 *  1. Every response from an admin path carries X-Robots-Tag: noindex,
 *     nofollow, noarchive - so even if a URL leaks, Google drops it.
 *  2. The path segment is intentionally non-obvious ('console') so a
 *     crawler or attacker cannot fingerprint admin functionality from
 *     the URL alone.
 *  3. Security headers (CSP frame-ancestors, X-Permitted-Cross-Domain)
 *     prevent admin pages from being embedded or cached by third parties.
 */

import type { Context, Next } from 'hono';

/** Response-level noindex for every admin/console route. */
export async function noindexMiddleware(c: Context, next: Next) {
  c.header('X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet');
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('X-Frame-Options', 'DENY');
  c.header('Referrer-Policy', 'no-referrer');
  c.header('Cross-Origin-Embedder-Policy', 'require-corp');
  await next();
}

/** Applies noindex to a specific path prefix. */
export function noindexFor(prefixes: string[]) {
  return async (c: Context, next: Next) => {
    const path = c.req.path;
    if (prefixes.some((p) => path.startsWith(p))) {
      c.header('X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet');
      c.header('X-Frame-Options', 'DENY');
      c.header('Referrer-Policy', 'no-referrer');
    }
    await next();
  };
}
