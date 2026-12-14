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
    // Entity-escape (never regex tag-stripping, which nested-tag tricks can
    // bypass): SSR HTML can only ever render this as inert text; the
    // browser replaces it with real DOMPurify output on hydration. Stored
    // content is already sanitized at write time by the backend.
    return html.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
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
