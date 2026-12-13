/**
 * NASVEN VartaLekh engagement — views, like reactions, bookmarks, follows.
 * Counts are derived at read time (reactions/follows tables); view_count is
 * an atomic counter column with in-process daily dedupe per viewer key.
 */

import { createHash } from 'node:crypto';
import { db } from '../../core/db/pool';
import { POST_LIST_SELECT } from './queries';
import { VartalekhService, type ServiceResult } from './service';
import { isInvalidUuidError, isUuidLike, toCount } from './utils';
import { tagsForPosts } from './tags.service';

export const REACTION_KINDS = ['like'] as const;
export type ReactionKind = (typeof REACTION_KINDS)[number];

// --------------------------------------------------------------------- views
const viewDedupe = new Map<string, string>(); // key -> yyyy-mm-dd

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Record a view for a Published+public post. The same viewer key (IP+UA,
 * hashed by the caller) counts once per UTC day per post. Returns the
 * recorded flag plus the post's current count when recorded.
 */
export async function recordPostView(
  postId: string,
  viewerKey: string
): Promise<{ recorded: boolean; view_count: number | null }> {
  const day = todayKey();
  const dedupeKey = createHash('sha256').update(`${postId}|${viewerKey}|${day}`).digest('hex');
  if (viewDedupe.get(dedupeKey) === day) return { recorded: false, view_count: null };
  if (viewDedupe.size > 10000) viewDedupe.clear();
  let res;
  try {
    res = await db.query(
      `UPDATE vartalekh_posts SET view_count = view_count + 1
       WHERE id = $1 AND status = 'Published' AND visibility = 'public'
       RETURNING view_count`,
      [postId]
    );
  } catch (err) {
    if (isInvalidUuidError(err)) return { recorded: false, view_count: null };
    throw err;
  }
  if (!res.rows.length) return { recorded: false, view_count: null };
  viewDedupe.set(dedupeKey, day);
  return { recorded: true, view_count: toCount(res.rows[0].view_count) };
}

// ----------------------------------------------------------------- reactions
export async function toggleReaction(
  postId: string,
  userId: string,
  kind: ReactionKind
): Promise<ServiceResult<{ liked: boolean; like_count: number }>> {
  let post;
  try {
    post = await db.query('SELECT id FROM vartalekh_posts WHERE id = $1', [postId]);
  } catch (err) {
    if (isInvalidUuidError(err)) return { ok: false, status: 404, message: 'Post not found' };
    throw err;
  }
  if (!post.rows.length) return { ok: false, status: 404, message: 'Post not found' };
  const inserted = await db.query(
    `INSERT INTO vartalekh_post_reactions (post_id, user_id, kind) VALUES ($1, $2, $3)
     ON CONFLICT (post_id, user_id, kind) DO NOTHING RETURNING user_id`,
    [postId, userId, kind]
  );
  let liked: boolean;
  if (inserted.rows.length) {
    liked = true;
  } else {
    await db.query('DELETE FROM vartalekh_post_reactions WHERE post_id = $1 AND user_id = $2 AND kind = $3', [
      postId, userId, kind,
    ]);
    liked = false;
  }
  const countRes = await db.query(
    'SELECT COUNT(*)::int AS count FROM vartalekh_post_reactions WHERE post_id = $1 AND kind = $2',
    [postId, kind]
  );
  return { ok: true, data: { liked, like_count: toCount(countRes.rows[0]?.count) } };
}

/** post_id -> like count, for a page of post ids (single grouped query). */
export async function likeCountsForPosts(postIds: string[]): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  if (!postIds.length) return out;
  const res = await db.query(
    `SELECT post_id, COUNT(*)::int AS count FROM vartalekh_post_reactions
     WHERE kind = 'like' AND post_id = ANY($1) GROUP BY post_id`,
    [postIds]
  );
  for (const r of res.rows as Array<Record<string, unknown>>) out.set(String(r.post_id), toCount(r.count));
  return out;
}

/** Viewer reaction/bookmark state for a page of post ids. */
export async function viewerEngagementForPosts(
  postIds: string[],
  userId: string | null
): Promise<{ liked: Set<string>; bookmarked: Set<string> }> {
  const liked = new Set<string>();
  const bookmarked = new Set<string>();
  if (!postIds.length || !userId) return { liked, bookmarked };
  const [likeRes, bookRes] = await Promise.all([
    db.query(
      "SELECT post_id FROM vartalekh_post_reactions WHERE user_id = $1 AND kind = 'like' AND post_id = ANY($2)",
      [userId, postIds]
    ),
    db.query('SELECT post_id FROM vartalekh_post_bookmarks WHERE user_id = $1 AND post_id = ANY($2)', [
      userId, postIds,
    ]),
  ]);
  for (const r of likeRes.rows as Array<Record<string, unknown>>) liked.add(String(r.post_id));
  for (const r of bookRes.rows as Array<Record<string, unknown>>) bookmarked.add(String(r.post_id));
  return { liked, bookmarked };
}

// ----------------------------------------------------------------- bookmarks
export async function setBookmark(
  postId: string,
  userId: string,
  bookmarked: boolean
): Promise<ServiceResult<{ bookmarked: boolean }>> {
  let post;
  try {
    post = await db.query('SELECT id FROM vartalekh_posts WHERE id = $1', [postId]);
  } catch (err) {
    if (isInvalidUuidError(err)) return { ok: false, status: 404, message: 'Post not found' };
    throw err;
  }
  if (!post.rows.length) return { ok: false, status: 404, message: 'Post not found' };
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

// ------------------------------------------------------------------- follows
export async function resolveAuthorUserId(idOrUsername: string): Promise<string | null> {
  const key = idOrUsername.trim();
  if (!key) return null;
  if (isUuidLike(key)) {
    const res = await db.query('SELECT id FROM users WHERE id = $1', [key]);
    return res.rows.length ? String(res.rows[0].id) : null;
  }
  const res = await db.query(
    'SELECT user_id FROM vartalekh_author_profiles WHERE username = $1',
    [key.toLowerCase()]
  );
  return res.rows.length ? String(res.rows[0].user_id) : null;
}

export async function setFollow(
  followerId: string,
  followeeId: string,
  following: boolean
): Promise<ServiceResult<{ following: boolean; follower_count: number }>> {
  if (followerId === followeeId) return { ok: false, status: 400, message: 'You cannot follow yourself' };
  if (following) {
    await db.query(
      'INSERT INTO vartalekh_author_follows (follower_id, followee_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [followerId, followeeId]
    );
  } else {
    await db.query('DELETE FROM vartalekh_author_follows WHERE follower_id = $1 AND followee_id = $2', [
      followerId, followeeId,
    ]);
  }
  const state = await getFollowState(followeeId, followerId);
  return { ok: true, data: { following, follower_count: state.follower_count } };
}

export async function getFollowState(
  followeeId: string,
  viewerId: string | null
): Promise<{ follower_count: number; following_by_me: boolean }> {
  const countRes = await db.query(
    'SELECT COUNT(*)::int AS count FROM vartalekh_author_follows WHERE followee_id = $1',
    [followeeId]
  );
  let followingByMe = false;
  if (viewerId) {
    const rel = await db.query(
      'SELECT follower_id FROM vartalekh_author_follows WHERE follower_id = $1 AND followee_id = $2',
      [viewerId, followeeId]
    );
    followingByMe = rel.rows.length > 0;
  }
  return { follower_count: toCount(countRes.rows[0]?.count), following_by_me: followingByMe };
}
