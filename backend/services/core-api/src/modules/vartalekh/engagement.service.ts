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
/**
 * Engagement probe: the post must exist AND be visible to the caller —
 * live public content, or the caller's own post (author previewing a draft).
 * A malformed UUID is simply "not found". Without the visibility gate any
 * authenticated user who learned a draft/private post id could attach a
 * reaction/bookmark to it and then read the full content from /bookmarks.
 */
export async function loadEngageablePost(
  postId: string,
  userId: string
): Promise<{ author_id: string; status: string; visibility: string } | null> {
  let res;
  try {
    res = await db.query(
      'SELECT author_id, status, visibility FROM vartalekh_posts WHERE id = $1',
      [postId]
    );
  } catch (err) {
    if (isInvalidUuidError(err)) return null;
    throw err;
  }
  if (!res.rows.length) return null;
  const row = res.rows[0] as Record<string, unknown>;
  const isLive = row.status === 'Published' && row.visibility !== 'private';
  const isOwn = String(row.author_id) === userId;
  if (!isLive && !isOwn) return null;
  return {
    author_id: String(row.author_id),
    status: String(row.status),
    visibility: String(row.visibility ?? 'public'),
  };
}

export async function toggleReaction(
  postId: string,
  userId: string,
  kind: ReactionKind
): Promise<ServiceResult<{ liked: boolean; like_count: number }>> {
  if (!(await loadEngageablePost(postId, userId))) return { ok: false, status: 404, message: 'Post not found' };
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
// setBookmark / listBookmarks live in bookmarks.service.ts (Rule 12 split);
// both use loadEngageablePost below so a non-public post is never engageable.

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
  const [countRes, relRes] = await Promise.all([
    db.query('SELECT COUNT(*)::int AS count FROM vartalekh_author_follows WHERE followee_id = $1', [
      followeeId,
    ]),
    viewerId
      ? db.query(
          'SELECT follower_id FROM vartalekh_author_follows WHERE follower_id = $1 AND followee_id = $2',
          [viewerId, followeeId]
        )
      : Promise.resolve(null),
  ]);
  return {
    follower_count: toCount(countRes.rows[0]?.count),
    following_by_me: relRes ? relRes.rows.length > 0 : false,
  };
}
