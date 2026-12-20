/**
 * Plain text from stored article HTML for meta descriptions and word counts.
 * CodeQL-safe: decode the common entities first, then drop only the `<` and
 * `>` characters (a regex removing whole tags can leave partial ones like
 * `<script` behind). No HTML is ever rendered from the result.
 */
export function htmlToPlainText(html: string): string {
  return (html || '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/[<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Builds the public article URL for a post. Stored slugs may already be in
 * the legacy /@<author>/<category>/a?a=<part> form; plain slugs are wrapped
 * into it so the [username]/[category]/[slug] route resolves them via the
 * `a` query param regardless of the author/category segments.
 */
export function articleHref(post: any): string {
  const raw = String(post?.slug || '');
  if (!raw) return '/blog';
  // Legacy stored slug (/@user/category/a?a=part) keeps working as-is.
  if (raw.includes('?a=')) return raw.startsWith('/') ? raw : `/${raw}`;
  if (raw.startsWith('/@') && raw.split('/').filter(Boolean).length === 3) return raw;
  const slugPart = raw.replace(/^\/+/, '').split('/').pop() || raw;
  const user = post.author_handle || post.author_username || post.username || 'author';
  const category = post.category_slug || 'general';
  // Canonical form: /@{author_handle}/{category_slug}/{slug}
  return `/@${user}/${category}/${slugPart}`;
}

/**
 * Card preview text for a post. List endpoints return a server-derived
 * `excerpt` (plain text, ≤200 chars) so cards never need the full HTML
 * `content`; the content-strip fallback covers detail-shaped payloads.
 *
 * The fallback sanitizes with DOMPurify before stripping tags: a naive
 * regex `<[^>]*>` can leave partial tags like `<script` behind, which
 * CodeQL flags as incomplete multi-character sanitization (HTML injection).
 */
export function postExcerpt(post: { excerpt?: string | null; content?: string | null }): string {
  if (post?.excerpt) return post.excerpt;
  if (post?.content) {
    // Never touch isomorphic-dompurify during SSR: it pulls in jsdom, which
    // crashes module init on Cloudflare Workers (OpenNext). List payloads
    // always carry a server-derived excerpt, so nothing is lost there; the
    // browser still gets the DOMPurify-derived text.
    if (typeof window === 'undefined') return '';
    try {
      const DOMPurify = require('isomorphic-dompurify') as {
        sanitize: (html: string, opts: { ALLOWED_TAGS: string[]; ALLOWED_ATTR: string[] }) => string;
      };
      return DOMPurify.sanitize(post.content, { ALLOWED_TAGS: [], ALLOWED_ATTR: [] }).substring(0, 200);
    } catch {
      // No regex tag-stripping (CodeQL incomplete-sanitization): without
      // DOMPurify there is no safe way to derive text, so return nothing
      // rather than a partially-stripped string.
      return '';
    }
  }
  return '';
}

// Mirrors the backend vartalekh slugify exactly: unicode-aware, combining
// marks (\p{M}) kept so Devanagari stays readable, 180-char cap, never empty.
export function slugify(text: string): string {
  const cleaned = text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^\p{L}\p{M}\p{N}-]+/gu, '')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
  const capped = cleaned.slice(0, 180).replace(/-+$/g, '');
  return capped || 'post';
}
