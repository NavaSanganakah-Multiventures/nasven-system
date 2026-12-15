/**
 * NASVEN VartaLekh bookmark service (Rule 12 split from engagement.service):
 * per-user bookmark writes plus the visibility-gated bookmark list, and the
 * shared "may this caller engage with this post?" probe.
 *
 * Bookmarks can outlive a takedown, so both the write path and the read path
 * enforce visibility: only live public posts — or the caller's own post — are
 * engageable/listed. Without this, any authenticated user who learned a
 * draft/private post id could bookmark it and read its title and excerpt from
 * /bookmarks.
 */

import { db } from '../../core/db/pool';
import { POST_LIST_SELECT } from './queries';
import { VartalekhService, type ServiceResult } from './service';
import { likeCountsForPosts, loadEngageablePost } from './engagement.service';
import { tagsForPosts } from './tags.service';

export async function setBookmark(
  postId: string,
  userId: string,
  bookmarked: boolean
): Promise<ServiceResult<{ bookmarked: boolean }>> {
  if (!(await loadEngageablePost(postId, userId))) {
    return { ok: false, status: 404, message: 'Post not found' };
  }
  if (bookmarked) {
    await db.query(
      'INSERT INTO vartalekh_post_bookmarks (post_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [postId, userId]
    );
  } else {
    await db.query('DELETE FROM vartalekh_post_bookmarks WHERE post_id = $1 AND user_id = $2', [postId, userId]);
  }
  return { ok: true, data: { bookmarked } };
}

export async function listBookmarks(userId: string, limit: number, offset: number) {
  const idsRes = await db.query(
    `SELECT post_id, created_at AS bookmarked_at FROM vartalekh_post_bookmarks
     WHERE user_id = $1 ORDER BY created_at DESC LIMIT ${limit} OFFSET ${offset}`,
    [userId]
  );
  const ids = (idsRes.rows as Array<Record<string, unknown>>).map((r) => String(r.post_id));
  if (!ids.length) return [];
  const res = await db.query(`SELECT ${POST_LIST_SELECT} WHERE p.id = ANY($1)`, [ids]);
  const byId = new Map(res.rows.map((r) => [String((r as Record<string, unknown>).id), r]));
  // Visibility guard: a post that is (or became) private / draft / rejected
  // must never leak its title or excerpt here unless the owner is the author.
  for (const id of ids) {
    const row = byId.get(id) as Record<string, unknown> | undefined;
    if (!row) continue;
    const isLive = row.status === 'Published' && row.visibility !== 'private';
    if (!isLive && String(row.author_id) !== userId) byId.delete(id);
  }
  const bookmarkedAt = new Map(
    (idsRes.rows as Array<Record<string, unknown>>).map((r) => [String(r.post_id), r.bookmarked_at])
  );
  const [likeCounts, tagMap] = await Promise.all([likeCountsForPosts(ids), tagsForPosts(ids)]);
  return ids
    .filter((id) => byId.has(id))
    .map((id) => ({
      ...VartalekhService.mapPost(byId.get(id) as Record<string, unknown>),
      like_count: likeCounts.get(id) ?? 0,
      tags: tagMap.get(id) ?? [],
      bookmarked_by_me: true,
      bookmarked_at: bookmarkedAt.get(id) ?? null,
    }));
}
