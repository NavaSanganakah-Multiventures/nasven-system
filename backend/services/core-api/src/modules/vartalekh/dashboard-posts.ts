/**
 * NASVEN VartaLekh dashboard post listing (Rule 12 split from service.ts).
 * Bounded page (limit ≤100 enforced by caller clamp) over the slim list
 * SELECT; superadmins see every post, authors only their own.
 */

import { db } from '../../core/db/pool';
import { POST_LIST_SELECT } from './queries';
import { VartalekhService } from './service';
import { isValidPostStatus } from './utils';
import { promoteDueScheduledPosts } from './scheduled';
import { recoverStuckPostReviews } from './review-recovery';
import { tagsForPosts } from './tags.service';
import type { VartalekhPostRow } from './types';

interface DashboardPostsOpts {
  userId: string;
  isAdmin: boolean;
  status?: string | null;
  q?: string | null;
  limit?: number;
  offset?: number;
}

export async function listDashboardPosts(opts: DashboardPostsOpts): Promise<VartalekhPostRow[]> {
  await promoteDueScheduledPosts();
  await recoverStuckPostReviews();
  const params: unknown[] = [];
  let where = '1 = 1';
  if (!opts.isAdmin) {
    params.push(opts.userId);
    where += ` AND p.author_id = $${params.length}`;
  }
  if (opts.status) {
    if (!isValidPostStatus(opts.status)) throw new Error('INVALID_STATUS_FILTER');
    params.push(opts.status);
    where += ` AND p.status = $${params.length}`;
  }
  if (opts.q) {
    params.push(`%${opts.q}%`);
    where += ` AND (p.title ILIKE $${params.length} OR p.content ILIKE $${params.length})`;
  }
  // Dashboard rows only render status/title/cover/date chips — the slim
  // list select (no content/meta blobs) is enough and far cheaper.
  // Bounded page (P0-6): ints are clamped by the controller, safe to inline.
  const limit = Math.min(Math.max(Math.trunc(opts.limit ?? 100) || 100, 1), 100);
  const offset = Math.max(Math.trunc(opts.offset ?? 0) || 0, 0);
  const res = await db.query(
    `SELECT ${POST_LIST_SELECT} WHERE ${where} ORDER BY COALESCE(p.published_at, p.updated_at) DESC LIMIT ${limit} OFFSET ${offset}`,
    params
  );
  const mapped = res.rows.map((r) => VartalekhService.mapPost(r as Record<string, unknown>));
  const tagMap = await tagsForPosts(mapped.map((p) => p.id));
  return mapped.map((p) => ({ ...p, tags: tagMap.get(p.id) ?? [] }));
}
