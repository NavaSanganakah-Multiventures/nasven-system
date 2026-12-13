/**
 * NASVEN VartaLekh comments controller — public approved reads, authed
 * create/delete, superadmin moderation queue (routes.ts guards apply).
 */

import { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import {
  COMMENT_STATUSES, createComment, deleteComment, listDashboardComments,
  listPublicComments, moderateComment, type CommentStatus,
} from './comments.service';
import { VartalekhService } from './service';
import { clampPagination } from './utils';

const fail = (c: Context, status: number, message: string) =>
  c.json({ error: message }, status as ContentfulStatusCode);

/** GET /posts/:id/comments — approved only, oldest first (raw array). */
export async function listPostComments(c: Context) {
  const { limit, offset } = clampPagination(c.req.query('page'), c.req.query('limit'));
  const rows = await listPublicComments(c.req.param('id') ?? '', limit, offset);
  if (rows === null) return fail(c, 404, 'Post not found');
  c.header('Cache-Control', 'public, max-age=30, s-maxage=120, stale-while-revalidate=600');
  return c.json(rows);
}

/** POST /posts/:id/comments — auth; pending unless post author/superadmin. */
export async function createPostComment(c: Context) {
  const user = c.get('user');
  const body = await c.req.json().catch(() => null);
  if (!body) return fail(c, 400, 'Invalid JSON payload');
  const result = await createComment({
    postId: c.req.param('id') ?? '',
    userId: String(user.userId),
    body: body.body,
    parentId: body.parent_id,
    isSuperAdmin: await VartalekhService.resolveSuperAdmin(user),
  });
  if (!result.ok || !result.data) return fail(c, result.status ?? 400, result.message || 'Could not post comment');
  return c.json(result.data, 201);
}

/** DELETE /comments/:id — comment author, post author, or superadmin. */
export async function deletePostComment(c: Context) {
  const user = c.get('user');
  const result = await deleteComment(c.req.param('id') ?? '', {
    userId: String(user.userId),
    isSuperAdmin: await VartalekhService.resolveSuperAdmin(user),
  });
  if (!result.ok) return fail(c, result.status ?? 400, result.message || 'Could not delete comment');
  return c.json({ message: 'Comment deleted successfully', id: result.data?.id });
}

/** GET /dashboard/comments?status=pending|approved|rejected|all — superadmin. */
export async function listModerationComments(c: Context) {
  const status = c.req.query('status') ?? 'pending';
  if (status !== 'all' && !(COMMENT_STATUSES as readonly string[]).includes(status)) {
    return fail(c, 400, 'Invalid status filter');
  }
  const { limit, offset } = clampPagination(c.req.query('page'), c.req.query('limit'));
  return c.json(await listDashboardComments(status, limit, offset));
}

/** PUT /dashboard/comments/:id/moderate {status} — superadmin. */
export async function moderatePostComment(c: Context) {
  const body = await c.req.json().catch(() => null);
  const status = body?.status as CommentStatus | undefined;
  if (status !== 'approved' && status !== 'rejected') {
    return fail(c, 400, 'Status must be approved or rejected');
  }
  const result = await moderateComment(c.req.param('id') ?? '', status);
  if (!result.ok || !result.data) return fail(c, result.status ?? 400, result.message || 'Could not moderate comment');
  return c.json({ message: `Comment ${status}`, id: result.data.id, status: result.data.status });
}
