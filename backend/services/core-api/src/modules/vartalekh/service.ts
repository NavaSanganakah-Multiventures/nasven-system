/** NASVEN VartaLekh posts service — db.query ($1) only; rules in utils.ts. */

import { db } from '../../core/db/pool';
import type {
  PostInput, PostStatus, VartalekhCategoryRow, VartalekhPostRow, VartalekhTokenUser,
} from './types';
import { canViewPost } from './access';
import {
  clampPagination, decideSuperAdminAccess, deriveAuthorHandle, ensureUniqueSlug, isInvalidUuidError,
  isUuidLike, isValidPostStatus, resolveCreateStatus, resolveUpdateStatus, slugify, toTextField,
} from './utils';

export interface ServiceResult<T> {
  ok: boolean;
  status?: number;
  message?: string;
  data?: T;
}
import { POST_JOIN, POST_LIST_SELECT } from './queries';
import { normalizeSeoScore, normalizeTagNames, validatePostInput } from './validation';
import { syncPostTags } from './tags.service';
import { schedulePendingEditAutoReview, schedulePostAutoReview } from './ai-review.service';
import { uniqueSlug as uniqueSlugFn } from './post-slug';
import { listDashboardPosts as fetchDashboardPosts } from './dashboard-posts';
import { resolveCategoryId as resolveCategoryIdFn } from './categories-admin.service';
import { getPostByIdOrSlug as fetchPostByIdOrSlug, listPublicPosts as fetchListPublicPosts } from './post-read';
import { sanitizePlainText, sanitizePostContent } from './sanitize';
import { parseScheduledAt } from './scheduled';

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
    return uniqueSlugFn(base, excludeId);
  }
  static async listPublicPosts(filters: {
    categorySlug?: string | null;
    tagSlug?: string | null;
    search?: string | null;
    pageRaw?: unknown;
    limitRaw?: unknown;
  }): Promise<VartalekhPostRow[]> {
    return fetchListPublicPosts(filters);
  }
  static async getPostByIdOrSlug(
    key: string,
    viewer: { userId: string; isSuperAdminVerified: boolean } | null,
    previewToken?: string | null
  ): Promise<VartalekhPostRow | null> {
    return fetchPostByIdOrSlug(key, viewer, previewToken);
  }
  static async getPostAuthorAndStatus(id: string): Promise<{ author_id: string; status: PostStatus } | null> {
    try {
      const res = await db.query('SELECT author_id, status FROM vartalekh_posts WHERE id = $1', [id]);
      return res.rows.length ? (res.rows[0] as { author_id: string; status: PostStatus }) : null;
    } catch (err) { if (isInvalidUuidError(err)) return null; throw err; }
  }
  static async resolveCategoryId(
    input: Pick<PostInput, 'category_id' | 'category_slug'>
  ): Promise<{ categoryId: string | null } | { error: string }> {
    return resolveCategoryIdFn(input);
  }
  static async createPost(authorId: string, input: PostInput, isSuperAdmin: boolean): Promise<ServiceResult<VartalekhPostRow>> {
    const invalid = validatePostInput(input, 'create');
    if (invalid) return { ok: false, status: 400, message: invalid };
    const cat = await VartalekhService.resolveCategoryId(input);
    if ('error' in cat) return { ok: false, status: 400, message: cat.error };
    const status = resolveCreateStatus(input.status, isSuperAdmin);
    const scheduledAt = parseScheduledAt(input.scheduled_at);
    if (status === 'Scheduled' && (!scheduledAt || scheduledAt <= new Date())) return { ok: false, status: 400, message: 'scheduled_at must be a future datetime for Scheduled posts' };
    let slug = await VartalekhService.uniqueSlug(input.slug || input.title || 'post');
    const params: unknown[] = [
      authorId, cat.categoryId, input.title, slug, sanitizePostContent(input.content || ''),
      input.excerpt == null ? null : sanitizePlainText(input.excerpt), input.cover_image_url || null, status,
      input.visibility === 'private' ? 'private' : 'public',
      status === 'Published' ? new Date() : null,
      normalizeSeoScore(input.seo_score),
      toTextField(input.meta_data), toTextField(input.faqs), scheduledAt,
    ];
    // Tag sync runs AFTER the loop so a sync failure can never re-insert.
    let created: VartalekhPostRow | null = null;
    for (let attempt = 0; attempt < 5 && !created; attempt++) {
      try {
        const res = await db.query(
          `INSERT INTO vartalekh_posts (author_id, category_id, title, slug, content, excerpt,
             cover_image_url, status, visibility, published_at, seo_score, meta_data, faqs, scheduled_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14) RETURNING *`,
          params
        );
        created = res.rows[0] as VartalekhPostRow;
      } catch (err) {
        if ((err as { code?: string })?.code !== '23505' || attempt === 4) throw err;
        slug = `${slug}-${attempt + 2}`;
        params[3] = slug;
      }
    }
    if (!created) return { ok: false, status: 500, message: 'Could not create post' };
    if (input.tags !== undefined) created.tags = await syncPostTags(String(created.id), normalizeTagNames(input.tags) ?? []);
    if (status === 'Pending Review' && input.status === 'Published') {
      schedulePostAutoReview(String(created.id), String(created.title ?? ''), String(created.content ?? ''), created.updated_at ? String(created.updated_at) : undefined);
    }
    return { ok: true, data: created };
  }
  static async updatePost(id: string, input: PostInput, current: { status: PostStatus }, isSuperAdmin: boolean, actorId?: string | null): Promise<ServiceResult<VartalekhPostRow>> {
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
    const touchesContent = input.title !== undefined || input.content !== undefined || input.excerpt !== undefined || input.cover_image_url !== undefined || input.slug !== undefined || input.tags !== undefined;
    if (current.status === 'Published' && !isSuperAdmin && touchesContent && (nextStatus === undefined || nextStatus === 'Published')) {
      const liveRes = await db.query('SELECT title, content, excerpt, cover_image_url, slug FROM vartalekh_posts WHERE id = $1', [id]);
      const live = liveRes.rows[0] as Record<string, unknown>;
      const mergedSlug = input.slug !== undefined ? await VartalekhService.uniqueSlug(input.slug, id) : String(live.slug ?? '');
      const capRes = await db.query(
        `INSERT INTO vartalekh_post_pending_versions (post_id, title, content, excerpt, cover_image_url, slug, tags, edited_by, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, CURRENT_TIMESTAMP)
         ON CONFLICT (post_id) DO UPDATE SET title = EXCLUDED.title, content = EXCLUDED.content,
           excerpt = EXCLUDED.excerpt, cover_image_url = EXCLUDED.cover_image_url, slug = EXCLUDED.slug,
           tags = EXCLUDED.tags, ai_review_verdict = NULL, ai_review_reason = NULL,
           edited_by = EXCLUDED.edited_by, updated_at = CURRENT_TIMESTAMP
         RETURNING updated_at`,
        [
          id,
          input.title ?? live.title,
          sanitizePostContent(input.content ?? String(live.content ?? '')),
          input.excerpt !== undefined ? (input.excerpt === null ? null : sanitizePlainText(input.excerpt)) : (live.excerpt ?? null),
          input.cover_image_url !== undefined ? input.cover_image_url : (live.cover_image_url ?? null),
          mergedSlug,
          input.tags !== undefined ? JSON.stringify(normalizeTagNames(input.tags) ?? []) : null,
          actorId ?? null,
        ]
      );
      schedulePendingEditAutoReview(id, capRes.rows[0]?.updated_at);
      return { ok: true, data: undefined };
    }
    if (input.title !== undefined) push('title', input.title);
    if (input.slug !== undefined) push('slug', await VartalekhService.uniqueSlug(input.slug, id));
    if (input.content !== undefined) push('content', sanitizePostContent(input.content));
    if (input.excerpt !== undefined) push('excerpt', input.excerpt === null ? null : sanitizePlainText(input.excerpt));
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
    if (nextStatus === 'Scheduled') {
      const when = parseScheduledAt(input.scheduled_at);
      if (!when || when <= new Date()) return { ok: false, status: 400, message: 'scheduled_at must be a future datetime for Scheduled posts' };
      push('scheduled_at', when);
    } else if (input.scheduled_at !== undefined) {
      push('scheduled_at', input.scheduled_at === null ? null : parseScheduledAt(input.scheduled_at));
    }
    if (nextStatus !== undefined) {
      push('status', nextStatus);
      if (nextStatus === 'Published' && current.status !== 'Published') {
        sets.push('published_at = CURRENT_TIMESTAMP');
      }
      if (current.status === 'Scheduled' && nextStatus !== 'Scheduled' && input.scheduled_at === undefined) {
        push('scheduled_at', null);
      }
      if (current.status === 'Needs Clarification' && nextStatus === 'Pending Review') { push('ai_review_verdict', 'pending'); push('ai_review_reason', null); }
    }
    if (!sets.length) return { ok: true, data: undefined };
    sets.push('updated_at = CURRENT_TIMESTAMP');
    params.push(id);
    try {
      const res = await db.query(
        `UPDATE vartalekh_posts SET ${sets.join(', ')} WHERE id = $${params.length} RETURNING *`,
        params
      );
      if (current.status === 'Published' && nextStatus !== undefined && nextStatus !== 'Published') {
        await db.query('DELETE FROM vartalekh_post_pending_versions WHERE post_id = $1', [id]);
      }
      const updated = res.rows[0] as VartalekhPostRow;
      if (input.tags !== undefined) updated.tags = await syncPostTags(String(updated.id), normalizeTagNames(input.tags) ?? []);
      if (nextStatus === 'Pending Review' && input.status === 'Published' && ['Draft', 'Rejected', 'Needs Clarification'].includes(current.status)) schedulePostAutoReview(id, String(updated.title ?? ''), String(updated.content ?? ''), updated.updated_at ?? undefined);
      return { ok: true, data: updated };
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
