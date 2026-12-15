/**
 * NASVEN VartaLekh public author page fetch (Rule 12 split from
 * profile.service.ts): author identity + follower state + published posts.
 * Delegated to by VartalekhProfileService.getAuthor.
 */

import { db } from '../../core/db/pool';
import { POST_LIST_SELECT } from './queries';
import { VartalekhService } from './service';
import { VartalekhProfileService } from './profile.service';
import { isUuidLike } from './utils';
import { getFollowState, likeCountsForPosts } from './engagement.service';
import { tagsForPosts } from './tags.service';
import type { VartalekhAuthorProfileRow, VartalekhPostRow } from './types';

  /** Public author by central UUID or by vartalekh username (source shape). */
export async function getAuthor(idOrUsername: string, viewerId?: string | null): Promise<{
    author: Record<string, unknown>;
    posts: VartalekhPostRow[];
  } | null> {
    let userId: string | null = null;
    let profile: VartalekhAuthorProfileRow | null = null;
    if (isUuidLike(idOrUsername)) {
      userId = idOrUsername;
    } else {
      const pres = await db.query(
        'SELECT * FROM vartalekh_author_profiles WHERE username = $1',
        [idOrUsername.toLowerCase()]
      );
      if (pres.rows.length) {
        profile = pres.rows[0] as VartalekhAuthorProfileRow;
        userId = String(profile.user_id);
      }
    }
    if (!userId) return null;
    const user = await VartalekhProfileService.getUserMinimal(userId);
    if (!user) return null;
    if (!profile) {
      const pres = await db.query('SELECT * FROM vartalekh_author_profiles WHERE user_id = $1', [userId]);
      profile = pres.rows.length ? (pres.rows[0] as VartalekhAuthorProfileRow) : null;
    }
    // Slim list select (no content/meta blobs): the author page only renders
    // excerpt cards. The visibility filter keeps private published posts
    // off the public page.
    const postsRes = await db.query(
      `SELECT ${POST_LIST_SELECT}
       WHERE p.author_id = $1 AND p.status = 'Published' AND p.visibility = 'public'
       ORDER BY COALESCE(p.published_at, p.updated_at) DESC LIMIT 100`,
      [userId]
    );
    const followState = await getFollowState(userId, viewerId ?? null);
    const authorPosts = postsRes.rows
      .filter((r) => (r as Record<string, unknown>).visibility !== 'private')
      .map((r) => VartalekhService.mapPost(r as Record<string, unknown>));
    const [likeCounts, tagMap] = await Promise.all([
      likeCountsForPosts(authorPosts.map((p) => p.id)),
      tagsForPosts(authorPosts.map((p) => p.id)),
    ]);
    return {
      author: {
        id: user.id,
        name: user.full_name,
        username: profile?.username ?? null,
        role: profile?.role ?? 'Author',
        bio: profile?.bio ?? null,
        artist_status: profile?.artist_status ?? null,
        created_at: user.created_at,
        follower_count: followState.follower_count,
        following_by_me: followState.following_by_me,
      },
      posts: authorPosts.map((p) => ({
        ...p,
        view_count: Number(p.view_count ?? 0),
        like_count: likeCounts.get(p.id) ?? 0,
        tags: tagMap.get(p.id) ?? [],
      })),
    };
  }
