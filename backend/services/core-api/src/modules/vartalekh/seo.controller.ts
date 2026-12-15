/**
 * NASVEN VartaLekh SEO/feed controller — sitemap.xml, robots.txt, RSS feed
 * and the public tag index. Split out of controller.ts (Rule 12).
 */

import { Context } from 'hono';
import { VartalekhSiteService } from './site.service';
import { buildRobotsTxt, buildRssXml, buildSitemapXml } from './seo';
import { listTags } from './tags.service';

const PUBLIC_CACHE_SITEMAP = 'public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400';
const PUBLIC_CACHE_FEED = 'public, max-age=300, s-maxage=900, stale-while-revalidate=3600';

export async function getSitemap(c: Context) {
  const { posts, categories, authors } = await VartalekhSiteService.getSitemapData();
  const xml = buildSitemapXml(
    posts.map((p) => ({
      slug: String(p.slug ?? ''),
      author_handle: (p.author_handle as string | null) ?? null,
      category_slug: (p.category_slug as string | null) ?? null,
      updated_at: (p.updated_at as string | null) ?? null,
      published_at: (p.published_at as string | null) ?? null,
    })),
    categories,
    authors
  );
  return c.body(xml, 200, { 'Content-Type': 'application/xml', 'Cache-Control': PUBLIC_CACHE_SITEMAP });
}

export async function getRobots(c: Context) {
  return c.body(buildRobotsTxt(), 200, { 'Content-Type': 'text/plain', 'Cache-Control': PUBLIC_CACHE_SITEMAP });
}

/** GET /feed[?category=slug] — RSS 2.0 of the latest published posts. */
export async function getFeed(c: Context) {
  const posts = await VartalekhSiteService.getFeedPosts(c.req.query('category') ?? null);
  const xml = buildRssXml(
    posts.map((p) => ({
      slug: String(p.slug ?? ''),
      title: (p.title as string | null) ?? null,
      excerpt: (p.excerpt as string | null) ?? null,
      author_handle: (p.author_handle as string | null) ?? null,
      category_slug: (p.category_slug as string | null) ?? null,
      updated_at: (p.updated_at as string | null) ?? null,
      published_at: (p.published_at as string | null) ?? null,
    }))
  );
  return c.body(xml, 200, { 'Content-Type': 'application/rss+xml; charset=utf-8', 'Cache-Control': PUBLIC_CACHE_FEED });
}

/** GET /tags — public tag index with published+public counts. */
export async function listPublicTags(c: Context) {
  c.header('Cache-Control', PUBLIC_CACHE_SITEMAP);
  return c.json(await listTags());
}
