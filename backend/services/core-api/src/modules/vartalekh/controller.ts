/**
 * NASVEN VartaLekh controller — public reads + authenticated author
 * actions. Success bodies keep the source VartaLekh shapes (raw arrays,
 * {message, ...}); errors are {error: string} like the source API.
 * (Auth-middleware 401s keep the core-api envelope — see handover notes.)
 */

import { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import { VartalekhService } from './service';
import { VartalekhProfileService } from './profile.service';
import { VartalekhSiteService } from './site.service';
import { VartalekhArtistService } from './artist.service';
import { buildRobotsTxt, buildSitemapXml } from './seo';
import { canManagePost, clampPagination, normalizeUsername, validateUsername } from './utils';
import { broadcastVartalekhRealtime } from './realtime';
import type { PostStatus } from './types';

const fail = (c: Context, status: number, message: string) =>
  c.json({ error: message }, status as ContentfulStatusCode);

/**
 * Public read cache policy (Phase 1 perf). Published blog content changes
 * rarely and is safe to share behind a CDN: browsers + proxies may serve
 * it for a minute, the edge for five, stale copies keep serving briefly
 * while revalidating. Authenticated responses (dashboard/profile) never
 * get this — only the public GETs below.
 */
const PUBLIC_CACHE = 'public, max-age=60, s-maxage=300, stale-while-revalidate=86400';
const PUBLIC_CACHE_CATEGORIES = 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400';
const PUBLIC_CACHE_SITEMAP = 'public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400';

export class VartalekhController {
  static async listPosts(c: Context) {
    const rows = await VartalekhService.listPublicPosts({
      categorySlug: c.req.query('category'),
      // Escape LIKE wildcards so % / _ / \ in the query are literals, not
      // pattern syntax (service wraps the value in %...% itself).
      search: c.req.query('search')?.replace(/[%_\\]/g, '\\$&') ?? null,
      pageRaw: c.req.query('page'),
      limitRaw: c.req.query('limit'),
    });
    c.header('Cache-Control', PUBLIC_CACHE);
    return c.json(rows);
  }

  static async getPost(c: Context) {
    const user = c.get('user');
    // Owner/admin previews are personalized: only fully public responses
    // (anonymous viewer, published+public post) may be shared-cached.
    const isPublicPreview = !user;
    const viewer = user
      ? { userId: String(user.userId), isSuperAdminVerified: await VartalekhService.resolveSuperAdmin(user) }
      : null;
    const post = await VartalekhService.getPostByIdOrSlug(c.req.param('idOrSlug') ?? '', viewer);
    if (!post) return fail(c, 404, 'Post not found');
    if (isPublicPreview && post.status === 'Published' && post.visibility === 'public') {
      c.header('Cache-Control', PUBLIC_CACHE);
    }
    return c.json(post);
  }

  static async listCategories(c: Context) {
    c.header('Cache-Control', PUBLIC_CACHE_CATEGORIES);
    return c.json(await VartalekhService.listCategories());
  }

  static async getAuthor(c: Context) {
    const result = await VartalekhProfileService.getAuthor(c.req.param('id') ?? '');
    if (!result) return fail(c, 404, 'Author not found');
    c.header('Cache-Control', PUBLIC_CACHE);
    return c.json(result);
  }

  static async getNavigation(c: Context) {
    c.header('Cache-Control', PUBLIC_CACHE_CATEGORIES);
    return c.json(await VartalekhSiteService.listNavigation());
  }

  static async getSettings(c: Context) {
    c.header('Cache-Control', PUBLIC_CACHE_CATEGORIES);
    return c.json(await VartalekhSiteService.getPublicSettings());
  }

  static async getSitemap(c: Context) {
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

  static async getRobots(c: Context) {
    return c.body(buildRobotsTxt(), 200, { 'Content-Type': 'text/plain', 'Cache-Control': PUBLIC_CACHE_SITEMAP });
  }

  static async createPost(c: Context) {
    const user = c.get('user');
    const body = await c.req.json().catch(() => null);
    if (!body?.title || !body?.content) return fail(c, 400, 'Missing required fields');
    const isAdmin = await VartalekhService.resolveSuperAdmin(user);
    // Publisher onboarding: a first-time author may have no vartalekh
    // profile row yet — ensure one (username NULL is fine) so identity
    // joins are stable from the very first post.
    await VartalekhProfileService.ensureProfile(String(user.userId));
    const result = await VartalekhService.createPost(String(user.userId), body, isAdmin);
    if (!result.ok || !result.data) return fail(c, result.status ?? 400, result.message || 'Could not create post');
    await VartalekhService.logSystem('info', 'vartalekh.posts', `post.created:${String(result.data.id)}`);
    broadcastVartalekhRealtime({ type: 'post.created', postId: String(result.data.id), status: String(result.data.status) });
    return c.json(
      {
        message: 'Post created successfully',
        id: result.data.id,
        slug: result.data.slug,
        status: result.data.status,
      },
      201
    );
  }

  /** Shared ownership gate for PUT/DELETE post: owner or verified superadmin. */
  private static async authorizePostAction(
    c: Context,
    id: string
  ): Promise<{ author_id: string; status: PostStatus } | Response> {
    const user = c.get('user');
    const current = await VartalekhService.getPostAuthorAndStatus(id);
    if (!current) {
      return fail(c, 404, 'Post not found') as unknown as Response;
    }
    const isAdmin = await VartalekhService.resolveSuperAdmin(user);
    if (!canManagePost({ userId: String(user.userId), isSuperAdminVerified: isAdmin }, current.author_id)) {
      return fail(c, 403, 'Forbidden') as unknown as Response;
    }
    return current;
  }

  static async updatePost(c: Context) {
    const id = c.req.param('id') ?? '';
    const current = await VartalekhController.authorizePostAction(c, id);
    if (current instanceof Response) return current;
    const user = c.get('user');
    const isAdmin = await VartalekhService.resolveSuperAdmin(user);
    const body = await c.req.json().catch(() => null);
    if (!body) return fail(c, 400, 'Invalid JSON payload');
    const result = await VartalekhService.updatePost(id, body, current, isAdmin);
    if (!result.ok) return fail(c, result.status ?? 400, result.message || 'Could not update post');
    broadcastVartalekhRealtime({
      type: 'post.updated',
      postId: id,
      status: result.data ? String(result.data.status) : undefined,
    });
    return c.json({ message: 'Post updated successfully', post: result.data ?? current });
  }

  static async deletePost(c: Context) {
    const id = c.req.param('id') ?? '';
    const current = await VartalekhController.authorizePostAction(c, id);
    if (current instanceof Response) return current;
    await VartalekhService.deletePost(id);
    await VartalekhService.logSystem('info', 'vartalekh.posts', `post.deleted:${id}`);
    broadcastVartalekhRealtime({ type: 'post.deleted', postId: id });
    return c.json({ message: 'Post deleted successfully' });
  }

  static async listDashboardPosts(c: Context) {
    const user = c.get('user');
    try {
      const { limit, offset } = clampPagination(c.req.query('page'), c.req.query('limit'));
      const rows = await VartalekhService.listDashboardPosts({
        userId: String(user.userId),
        isAdmin: await VartalekhService.resolveSuperAdmin(user),
        status: c.req.query('status'),
        q: c.req.query('q'),
        // No explicit limit param -> dashboard default page of 100 (P0-6 bound).
        limit: c.req.query('limit') ? limit : 100,
        offset,
      });
      return c.json(rows);
    } catch (err: any) {
      if (err?.message === 'INVALID_STATUS_FILTER') return fail(c, 400, 'Invalid status filter');
      throw err;
    }
  }

  static async getProfile(c: Context) {
    const merged = await VartalekhProfileService.getProfileMerged(String(c.get('user').userId));
    if (!merged) return fail(c, 404, 'User not found');
    return c.json(merged);
  }

  static async updateProfile(c: Context) {
    const body = await c.req.json().catch(() => null);
    if (!body) return fail(c, 400, 'Invalid JSON payload');
    const input: { username?: string; bio?: string } = {};
    if (body.username !== undefined) {
      const normalized = normalizeUsername(String(body.username));
      const problem = validateUsername(normalized);
      if (problem) return fail(c, 400, problem);
      input.username = normalized;
    }
    if (body.bio !== undefined) input.bio = body.bio === null ? '' : String(body.bio);
    const result = await VartalekhProfileService.updateProfile(String(c.get('user').userId), input);
    if (!result.ok || !result.data) return fail(c, result.status ?? 400, result.message || 'Could not update profile');
    return c.json(result.data);
  }

  static async applyArtist(c: Context) {
    const body = await c.req.json().catch(() => ({}));
    try {
      await VartalekhArtistService.applyArtist(String(c.get('user').userId), {
        bio: body?.bio ? String(body.bio) : undefined,
        portfolio_links: body?.portfolio_links,
        categories: body?.categories,
      });
    } catch (err) {
      if ((err as Error)?.message === 'ARTIST_APPLICATION_PENDING_EXISTS') {
        return fail(c, 409, 'You already have a pending artist application');
      }
      if ((err as Error)?.message === 'ARTIST_ALREADY_APPROVED') {
        return fail(c, 409, 'You are already an approved artist');
      }
      throw err;
    }
    broadcastVartalekhRealtime({ type: 'artist.applied' });
    return c.json({ message: 'Artist application submitted.' });
  }

  static async artistSummary(c: Context) {
    const summary = await VartalekhArtistService.getArtistSummary(String(c.get('user').userId));
    if (!summary) return fail(c, 404, 'User not found');
    return c.json(summary);
  }

  static async artistPosts(c: Context) {
    return c.json(await VartalekhArtistService.getArtistPosts(String(c.get('user').userId)));
  }
}
