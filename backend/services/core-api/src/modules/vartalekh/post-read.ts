/**
 * NASVEN VartaLekh public post reads (Rule 12 split from service.ts):
 * published list (search_vec/tsquery) + detail fetch with the
 * canViewPost visibility gate. Delegated to by VartalekhService.
 */

import { db } from '../../core/db/pool';
import { POST_JOIN, POST_LIST_SELECT } from './queries';
import { VartalekhService } from './service';
import { canViewPost } from './access';
import { clampPagination, isUuidLike } from './utils';
import { promoteDueScheduledPosts } from './scheduled';
import { likeCountsForPosts, viewerEngagementForPosts } from './engagement.service';
import { tagsForPosts } from './tags.service';
import { validatePreviewToken } from './preview.service';
import { recoverStuckPostReviews } from './review-recovery';
import type { VartalekhPostRow } from './types';

export async function listPublicPosts(filters: {
    categorySlug?: string | null;
    tagSlug?: string | null;
    search?: string | null;
    pageRaw?: unknown;
    limitRaw?: unknown;
  }): Promise<VartalekhPostRow[]> {
    await promoteDueScheduledPosts();
    // First read after a restart re-queues stale AI reviews (throttled inside).
    await recoverStuckPostReviews();
    const { limit, offset } = clampPagination(filters.pageRaw, filters.limitRaw);
    const params: unknown[] = [];
    let where = "p.status = 'Published' AND p.visibility = 'public'";
    if (filters.categorySlug) {
      params.push(filters.categorySlug);
      where += ` AND c.slug = $${params.length}`;
    }
    if (filters.tagSlug) {
      params.push(filters.tagSlug.trim().toLowerCase());
      where += ` AND EXISTS (SELECT 1 FROM vartalekh_post_tags pt JOIN vartalekh_tags t ON t.id = pt.tag_id WHERE pt.post_id = p.id AND t.slug = $${params.length})`;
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
    const mapped = res.rows
      .filter((r) => (r as Record<string, unknown>).visibility !== 'private')
      .map((r) => VartalekhService.mapPost(r as Record<string, unknown>));
    const [counts, tagMap] = await Promise.all([
      likeCountsForPosts(mapped.map((p) => p.id)),
      tagsForPosts(mapped.map((p) => p.id)),
    ]);
    return mapped.map((p) => ({
      ...p,
      view_count: Number(p.view_count ?? 0),
      like_count: counts.get(p.id) ?? 0,
      tags: tagMap.get(p.id) ?? [],
    }));
  }

async function fetchPostBy(column: 'id' | 'slug', key: string): Promise<VartalekhPostRow | null> {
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
export async function getPostByIdOrSlug(
    key: string,
    viewer: { userId: string; isSuperAdminVerified: boolean } | null,
    previewToken?: string | null
  ): Promise<VartalekhPostRow | null> {
    await promoteDueScheduledPosts();
    let row: VartalekhPostRow | null = null;
    if (isUuidLike(key)) row = await fetchPostBy('id', key);
    if (!row) row = await fetchPostBy('slug', key);
    if (!row) return null;
    const previewOk = previewToken ? await validatePreviewToken(row.id, previewToken) : false;
    if (!canViewPost(row, viewer, previewOk)) return null;
    const [counts, viewerState, tagMap] = await Promise.all([
      likeCountsForPosts([row.id]),
      viewerEngagementForPosts([row.id], viewer?.userId ?? null),
      tagsForPosts([row.id]),
    ]);
    return {
      ...row,
      view_count: Number(row.view_count ?? 0),
      like_count: counts.get(row.id) ?? 0,
      viewer_liked: viewerState.liked.has(row.id),
      bookmarked_by_me: viewerState.bookmarked.has(row.id),
      tags: tagMap.get(row.id) ?? [],
    };
  }
