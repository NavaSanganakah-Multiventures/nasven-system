/** NASVEN VartaLekh posts service — db.query ($1) only; rules in utils.ts. */

import { db } from '../../core/db/pool';
import type {
  PostInput, PostStatus, VartalekhCategoryRow, VartalekhPostRow, VartalekhTokenUser,
} from './types';
import { canViewPost } from './access';
import {
  clampPagination, decideSuperAdminAccess, deriveAuthorHandle, ensureUniqueSlug,
  isUuidLike, isValidPostStatus, resolveCreateStatus, resolveUpdateStatus,
  slugify, toTextField,
} from './utils';

export interface ServiceResult<T> {
  ok: boolean;
  status?: number;
  message?: string;
  data?: T;
}
import { POST_JOIN, POST_LIST_SELECT } from './queries';
import { normalizeSeoScore, validatePostInput } from './validation';
import { listDashboardPosts as fetchDashboardPosts } from './dashboard-posts';

export { POST_JOIN, POST_LIST_SELECT };

export class VartalekhService {
  static mapPost(row: Record<string, unknown>): VartalekhPostRow {
    // author_name from central users join; fallback only if truly no user row.
    const authorName = (row.author_name as string | undefined) || (row.full_name as string | undefined) || 'Unknown Author';
    const handle = (row.author_handle as string | null | undefined) || '';
    return {
      ...(row as VartalekhPostRow),
      category_slug: (row.category_slug as string) || 'uncategorized',
      category_name: (row.category_name as string) || 'Uncategorized',
      author_name: authorName,
      // Username-less author: slugified-name handle, never generic 'author' while a name exists.
      author_handle: handle.trim() ? handle : deriveAuthorHandle(authorName),
    };
  }

  /** Token claim AND DB is_superadmin flag — mirrors rbac verifySuperAdminDb. */
  static async resolveSuperAdmin(user: VartalekhTokenUser | undefined): Promise<boolean> {
    if (!user?.userId || user.isSuperAdmin !== true) return false;
    try {
      const res = await db.query<{ is_superadmin: boolean }>(
        'SELECT is_superadmin FROM users WHERE id = $1',
        [user.userId]
      );
      return decideSuperAdminAccess(true, res.rows[0]?.is_superadmin);
    } catch {
      return false;
    }
  }

  /** Best-effort audit log; never throws, never carries secrets/PII. */
  static async logSystem(level: string, context: string, message: string): Promise<void> {
    try {
      await db.query(
        'INSERT INTO vartalekh_system_logs (level, context, message) VALUES ($1, $2, $3)',
        [level, context, message]
      );
    } catch {
      /* logging must never break the request */
    }
  }
  static async uniqueSlug(base: string, excludeId?: string): Promise<string> {
    const root = slugify(base);
    const taken = new Set<string>();
    let candidate = root;
    for (let i = 0; i < 60; i++) {
      const res = await db.query('SELECT id FROM vartalekh_posts WHERE slug = $1', [candidate]);
      const clash = res.rows.some((r: Record<string, unknown>) => !excludeId || String(r.id) !== excludeId);
      if (!clash) return candidate;
      taken.add(candidate);
      candidate = ensureUniqueSlug(root, taken);
    }
    return candidate;
  }
  static async listPublicPosts(filters: {
    categorySlug?: string | null;
    search?: string | null;
    pageRaw?: unknown;
    limitRaw?: unknown;
  }): Promise<VartalekhPostRow[]> {
    const { limit, offset } = clampPagination(filters.pageRaw, filters.limitRaw);
    const params: unknown[] = [];
    let where = "p.status = 'Published' AND p.visibility = 'public'";
    if (filters.categorySlug) {
      params.push(filters.categorySlug);
      where += ` AND c.slug = $${params.length}`;
    }
    if (filters.search) {
      // Title search stays (ILIKE on the indexed status range is cheap at
      // blog scale); body search moves to the trigram index (migration
      // 0075) wrapped as `(p.content LIKE $n ESCAPE '\' OR vec @@
      // plainto_tsquery)` so a plain substring still matches. The mock DB
      // cannot evaluate either side, so tests assert shape only here.
      params.push(`%${filters.search}%`);
      where += ` AND (p.title ILIKE $${params.length} OR p.content LIKE $${params.length} ESCAPE '\\' OR p.search_vec @@ plainto_tsquery('simple', $${params.length}))`;
    }
    params.push(limit, offset);
    const sql =
      `SELECT ${POST_LIST_SELECT} WHERE ${where} ` +
      `ORDER BY p.published_at DESC NULLS LAST, p.updated_at DESC LIMIT $${params.length - 1} OFFSET $${params.length}`;
    const res = await db.query(sql, params);
    // JS guard as safety net (SQL above is primary on PostgreSQL): a private
    // post must never reach the public list even if a query changes later.
    return res.rows
      .filter((r) => (r as Record<string, unknown>).visibility !== 'private')
      .map((r) => VartalekhService.mapPost(r as Record<string, unknown>));
  }

  private static async fetchPostBy(column: 'id' | 'slug', key: string): Promise<VartalekhPostRow | null> {
    // Two-step detail fetch (Phase 1 perf): a slug almost always misses the
    // UUID probe, so resolve the id with the cheap indexed lookup first and
    // only then pull the full joined row once — no wasted full-row join on
    // the miss path, and the visible row is fetched exactly once.
    const probe = await db.query(`SELECT id FROM vartalekh_posts WHERE ${column} = $1`, [key]);
    const id = probe.rows.length ? String((probe.rows[0] as Record<string, unknown>).id) : null;
    if (!id) return null;
    const res = await db.query(`SELECT ${POST_JOIN} WHERE p.id = $1`, [id]);
    return res.rows.length ? VartalekhService.mapPost(res.rows[0] as Record<string, unknown>) : null;
  }

  /** Public detail: Published+public for everyone; anything else only owner/superadmin preview (canViewPost). */
  static async getPostByIdOrSlug(
    key: string,
    viewer: { userId: string; isSuperAdminVerified: boolean } | null
  ): Promise<VartalekhPostRow | null> {
    let row: VartalekhPostRow | null = null;
    if (isUuidLike(key)) row = await VartalekhService.fetchPostBy('id', key);
    if (!row) row = await VartalekhService.fetchPostBy('slug', key);
    if (!row) return null;
    return canViewPost(row, viewer) ? row : null;
  }
  static async getPostAuthorAndStatus(id: string): Promise<{ author_id: string; status: PostStatus } | null> {
    const res = await db.query('SELECT author_id, status FROM vartalekh_posts WHERE id = $1', [id]);
    return res.rows.length ? (res.rows[0] as { author_id: string; status: PostStatus }) : null;
  }
  static async resolveCategoryId(
    input: Pick<PostInput, 'category_id' | 'category_slug'>
  ): Promise<{ categoryId: string | null } | { error: string }> {
    if (input.category_id) {
      if (!isUuidLike(input.category_id)) return { error: 'Invalid category_id' };
      const res = await db.query('SELECT id FROM vartalekh_categories WHERE id = $1', [input.category_id]);
      if (!res.rows.length) return { error: 'Category not found' };
      return { categoryId: input.category_id };
    }
    if (input.category_slug) {
      const res = await db.query('SELECT id FROM vartalekh_categories WHERE slug = $1', [slugify(input.category_slug)]);
      return { categoryId: res.rows.length ? String(res.rows[0].id) : null };
    }
    return { categoryId: null };
  }
  static async createPost(authorId: string, input: PostInput, isSuperAdmin: boolean): Promise<ServiceResult<VartalekhPostRow>> {
    const invalid = validatePostInput(input, 'create');
    if (invalid) return { ok: false, status: 400, message: invalid };
    const cat = await VartalekhService.resolveCategoryId(input);
    if ('error' in cat) return { ok: false, status: 400, message: cat.error };
    const status = resolveCreateStatus(input.status, isSuperAdmin);
    let slug = await VartalekhService.uniqueSlug(input.slug || input.title || 'post');
    const params: unknown[] = [
      authorId, cat.categoryId, input.title, slug, input.content || '',
      input.excerpt ?? null, input.cover_image_url || null, status,
      input.visibility === 'private' ? 'private' : 'public',
      status === 'Published' ? new Date() : null,
      normalizeSeoScore(input.seo_score),
      toTextField(input.meta_data), toTextField(input.faqs),
    ];
    // Slug race (P0-3): on PG 23505 retry with a suffix instead of 500.
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        const res = await db.query(
          `INSERT INTO vartalekh_posts (author_id, category_id, title, slug, content, excerpt,
             cover_image_url, status, visibility, published_at, seo_score, meta_data, faqs)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13) RETURNING *`,
          params
        );
        return { ok: true, data: res.rows[0] as VartalekhPostRow };
      } catch (err) {
        if ((err as { code?: string })?.code !== '23505' || attempt === 4) throw err;
        slug = `${slug}-${attempt + 2}`;
        params[3] = slug;
      }
    }
    return { ok: false, status: 500, message: 'Could not create post' };
  }
  static async updatePost(id: string, input: PostInput, current: { status: PostStatus }, isSuperAdmin: boolean): Promise<ServiceResult<VartalekhPostRow>> {
    const invalid = validatePostInput(input, 'update');
    if (invalid) return { ok: false, status: 400, message: invalid };
    const sets: string[] = [];
    const params: unknown[] = [];
    const push = (col: string, val: unknown) => {
      params.push(val);
      sets.push(`${col} = $${params.length}`);
    };
    if (input.visibility !== undefined && !['public', 'private'].includes(input.visibility)) {
      return { ok: false, status: 400, message: 'Invalid visibility' };
    }
    const nextStatus = resolveUpdateStatus(input.status, current.status, isSuperAdmin);
    if (nextStatus === null) return { ok: false, status: 400, message: 'Invalid status value' };
    if (input.title !== undefined) push('title', input.title);
    if (input.slug !== undefined) push('slug', await VartalekhService.uniqueSlug(input.slug, id));
    if (input.content !== undefined) push('content', input.content);
    if (input.excerpt !== undefined) push('excerpt', input.excerpt);
    if (input.cover_image_url !== undefined) push('cover_image_url', input.cover_image_url);
    if (input.category_id !== undefined || input.category_slug !== undefined) {
      const cat = await VartalekhService.resolveCategoryId(input);
      if ('error' in cat) return { ok: false, status: 400, message: cat.error };
      push('category_id', cat.categoryId);
    }
    if (input.seo_score !== undefined) push('seo_score', normalizeSeoScore(input.seo_score));
    if (input.meta_data !== undefined) push('meta_data', toTextField(input.meta_data));
    if (input.faqs !== undefined) push('faqs', toTextField(input.faqs));
    if (input.visibility !== undefined) push('visibility', input.visibility);
    if (nextStatus !== undefined) {
      push('status', nextStatus);
      if (nextStatus === 'Published' && current.status !== 'Published') {
        sets.push('published_at = CURRENT_TIMESTAMP');
      }
    }
    if (!sets.length) return { ok: true, data: undefined };
    sets.push('updated_at = CURRENT_TIMESTAMP');
    params.push(id);
    try {
      const res = await db.query(
        `UPDATE vartalekh_posts SET ${sets.join(', ')} WHERE id = $${params.length} RETURNING *`,
        params
      );
      return { ok: true, data: res.rows[0] as VartalekhPostRow };
    } catch (err) {
      // Slug race on update (P0-3): 23505 -> honest 409, not 500.
      if ((err as { code?: string })?.code === '23505') return { ok: false, status: 409, message: 'Slug already in use' };
      throw err;
    }
  }
  static async deletePost(id: string): Promise<boolean> {
    const res = await db.query('DELETE FROM vartalekh_posts WHERE id = $1 RETURNING id', [id]);
    return res.rows.length > 0;
  }
  // Body in dashboard-posts.ts (Rule 12 split); delegate keeps the surface.
  static async listDashboardPosts(opts: { userId: string; isAdmin: boolean; status?: string | null; q?: string | null; limit?: number; offset?: number }): Promise<VartalekhPostRow[]> {
    return fetchDashboardPosts(opts);
  }
  static async listCategories(): Promise<VartalekhCategoryRow[]> {
    const res = await db.query('SELECT * FROM vartalekh_categories ORDER BY name ASC');
    return res.rows as VartalekhCategoryRow[];
  }
}
