/**
 * NASVEN VartaLekh engagement controller — views, like reactions,
 * bookmarks, author follows. Auth-gated writes use the central
 * authMiddleware; the view beacon is public (server-side dedupe).
 */

import { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import {
  REACTION_KINDS, getFollowState, listBookmarks, recordPostView,
  resolveAuthorUserId, setBookmark, setFollow, toggleReaction,
} from './engagement.service';
import { clampPagination } from './utils';

const fail = (c: Context, status: number, message: string) =>
  c.json({ error: message }, status as ContentfulStatusCode);

export class VartalekhEngagementController {
  /** POST /posts/:id/view — public beacon; increments only for live posts. */
  static async recordView(c: Context) {
    const ip =
      c.req.header('CF-Connecting-IP')?.trim() ||
      (c.req.header('x-forwarded-for') || '').split(',')[0]?.trim() ||
      'unknown';
    const viewerKey = `${ip}|${c.req.header('user-agent') || ''}`;
    const result = await recordPostView(c.req.param('id') ?? '', viewerKey);
    return c.json({ ok: true, recorded: result.recorded, view_count: result.view_count });
  }

  /** POST /posts/:id/reactions {kind} — auth; toggles the viewer's reaction. */
  static async toggleReaction(c: Context) {
    const body = await c.req.json().catch(() => null);
    const kind = body?.kind ?? 'like';
    if (!(REACTION_KINDS as readonly string[]).includes(String(kind))) {
      return fail(c, 400, 'Unsupported reaction kind');
    }
    const user = c.get('user');
    const result = await toggleReaction(String(c.req.param('id') ?? ''), String(user.userId), kind);
    if (!result.ok || !result.data) return fail(c, result.status ?? 400, result.message || 'Could not update reaction');
    return c.json(result.data);
  }

  static async bookmark(c: Context) {
    const user = c.get('user');
    const result = await setBookmark(String(c.req.param('id') ?? ''), String(user.userId), true);
    if (!result.ok || !result.data) return fail(c, result.status ?? 400, result.message || 'Could not bookmark post');
    return c.json(result.data, 201);
  }

  static async unbookmark(c: Context) {
    const user = c.get('user');
    const result = await setBookmark(String(c.req.param('id') ?? ''), String(user.userId), false);
    if (!result.ok || !result.data) return fail(c, result.status ?? 400, result.message || 'Could not remove bookmark');
    return c.json(result.data);
  }

  /** GET /bookmarks — caller's bookmarked posts, newest first (raw array). */
  static async listBookmarks(c: Context) {
    const user = c.get('user');
    const { limit, offset } = clampPagination(c.req.query('page'), c.req.query('limit'));
    return c.json(await listBookmarks(String(user.userId), limit, offset));
  }

  static async follow(c: Context) {
    return VartalekhEngagementController.setFollowState(c, true);
  }

  static async unfollow(c: Context) {
    return VartalekhEngagementController.setFollowState(c, false);
  }

  private static async setFollowState(c: Context, following: boolean) {
    const user = c.get('user');
    const followeeId = await resolveAuthorUserId(c.req.param('id') ?? '');
    if (!followeeId) return fail(c, 404, 'Author not found');
    const result = await setFollow(String(user.userId), followeeId, following);
    if (!result.ok || !result.data) return fail(c, result.status ?? 400, result.message || 'Could not update follow');
    return c.json(result.data);
  }

  /** Shared follow-state reader for author payloads. */
  static async followState(followeeId: string, viewerId: string | null) {
    return getFollowState(followeeId, viewerId);
  }
}
