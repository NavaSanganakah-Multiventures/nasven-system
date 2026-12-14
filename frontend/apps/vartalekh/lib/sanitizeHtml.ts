'use client';

/**
 * Render-side HTML sanitizer (second layer behind server-side
 * sanitize-on-write in the core-api).
 *
 * isomorphic-dompurify pulls in jsdom at import time, which CRASHES module
 * initialization on Cloudflare Workers (OpenNext) during SSR — that took
 * down every route importing this helper (/author/[id] returned 500 even
 * with zero posts). So: never import it on the server. SSR renders a
 * tag-stripped text fallback; the browser loads DOMPurify lazily on first
 * use and hydrates the full sanitized HTML.
 */
let cachedPurifier: { sanitize: (html: string) => string } | null = null;

export function sanitizeHtml(html: string): string {
  if (!html) return '';
  if (typeof window === 'undefined') {
    return html
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<[^>]*>/g, '');
  }
  if (!cachedPurifier) {
    // Lazy require so jsdom is never evaluated during SSR/bundling paths
    // that run on the server.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('isomorphic-dompurify') as { default?: { sanitize: (h: string) => string }; sanitize?: (h: string) => string };
    cachedPurifier = mod.default ?? (mod as { sanitize: (h: string) => string });
  }
  return cachedPurifier.sanitize(html);
}
