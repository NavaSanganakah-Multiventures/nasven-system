/**
 * NASVEN VartaLekh SEO helpers — canonical post URLs, sitemap XML,
 * robots.txt. Pure functions (unit-tested). Canonical public post path
 * is /@username/category/slug (source format, clean slug segment).
 */

import { VARTALEKH_BASE_URL } from './types';

export function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function pageUrl(path: string): string {
  return `${VARTALEKH_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

/** Canonical public post URL: https://vartalekh.in/@username/category/slug */
export function buildPostUrl(post: {
  slug: string;
  author_handle?: string | null;
  category_slug?: string | null;
}): string {
  const handle = encodeURIComponent((post.author_handle || 'author').trim() || 'author');
  const category = encodeURIComponent((post.category_slug || 'uncategorized').trim() || 'uncategorized');
  return pageUrl(`/@${handle}/${category}/${encodeURIComponent(post.slug)}`);
}

export interface SitemapPost {
  slug: string;
  author_handle?: string | null;
  category_slug?: string | null;
  updated_at?: string | null;
  published_at?: string | null;
}

function isoOrNow(value?: string | null): string {
  const d = value ? new Date(value) : new Date();
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

/** Source sitemap shape, with clean-slug canonical post URLs. */
export function buildSitemapXml(
  posts: SitemapPost[],
  categories: Array<{ slug: string }>,
  authors: Array<{ user_id?: string; id?: string; username?: string | null; updated_at?: string | null }>
): string {
  const now = new Date().toISOString();
  const url = (loc: string, lastmod: string, freq: string, prio: string) =>
    `<url><loc>${escapeXml(loc)}</loc><lastmod>${lastmod}</lastmod>` +
    `<changefreq>${freq}</changefreq><priority>${prio}</priority></url>`;
  const postUrls = posts.map((p) => url(buildPostUrl(p), isoOrNow(p.updated_at || p.published_at), 'weekly', '0.8')).join('');
  const categoryUrls = categories.map((c) => url(pageUrl(`/c?c=${encodeURIComponent(c.slug)}`), now, 'monthly', '0.5')).join('');
  // Author URLs always use the real /author/:id route — the old /@username
  // single-segment form has no frontend route and 404s (audit P0-9).
  const authorUrls = authors
    .map((a) => {
      const id = (a.user_id || a.id || '').trim();
      if (!id) return '';
      return url(pageUrl(`/author/${encodeURIComponent(id)}`), isoOrNow(a.updated_at), 'monthly', '0.4');
    })
    .join('');
  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">` +
    url(pageUrl('/'), now, 'daily', '1.0') +
    url(pageUrl('/blog'), now, 'daily', '0.9') +
    url(pageUrl('/about'), now, 'monthly', '0.3') +
    url(pageUrl('/contact'), now, 'monthly', '0.3') +
    url(pageUrl('/privacy'), now, 'monthly', '0.2') +
    url(pageUrl('/terms'), now, 'monthly', '0.2') +
    `${postUrls}${categoryUrls}${authorUrls}</urlset>`
  );
}

export function buildRobotsTxt(baseUrl: string = VARTALEKH_BASE_URL): string {
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /dashboard/',
    'Disallow: /api/',
    'Disallow: /login',
    'Disallow: /signup',
    '',
    `Sitemap: ${baseUrl.replace(/\/+$/, '')}/sitemap.xml`,
    '',
  ].join('\n');
}
