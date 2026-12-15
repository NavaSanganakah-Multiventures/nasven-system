/**
 * NASVEN VartaLekh comments — moderated (pending by default; post author
 * and superadmin comments auto-approve). Bodies are stored as sanitized
 * plain text (all tags stripped at write time).
 */

import { db } from '../../core/db/pool';
import { VartalekhService, type ServiceResult } from './service';
import { sanitizePlainText } from './sanitize';
import { scheduleCommentAutoReview } from './ai-review.service';
import { isInvalidUuidError, isUuidLike } from './utils';

export const COMMENT_BODY_MAX = 2000;
export const COMMENT_STATUSES = ['pending', 'approved', 'rejected'] as const;
export type CommentStatus = (typeof COMMENT_STATUSES)[number];

export interface CommentRow {
  id: string;
  post_id: string;
  author_id: string;
  author_name: string | null;
  author_handle: string | null;
  body: string;
  parent_id: string | null;
  status: CommentStatus;
  created_at: string | null;
  updated_at?: string | null;
  post_title?: string | null;
  [key: string]: unknown;
}

const COMMENT_SELECT = `c.id, c.post_id, c.author_id, c.parent_id, c.body, c.status,
  c.created_at, c.updated_at, u.full_name AS author_name, pr.username AS author_handle`;
const COMMENT_JOINS = `FROM vartalekh_comments c
  JOIN users u ON u.id = c.author_id
  LEFT JOIN vartalekh_author_profiles pr ON pr.user_id = c.author_id`;

async function findCommentRow(id: string): Promise<CommentRow | null> {
  const res = await db.query(`SELECT ${COMMENT_SELECT} ${COMMENT_JOINS} WHERE c.id = $1`, [id]);
  return res.rows.length ? (res.rows[0] as CommentRow) : null;
}

async function findPublicPost(postId: string): Promise<{ author_id: string } | null> {
  try {
    const res = await db.query(
      "SELECT author_id FROM vartalekh_posts WHERE id = $1 AND status = 'Published' AND visibility = 'public'",
      [postId]
    );
    return res.rows.length ? (res.rows[0] as { author_id: string }) : null;
  } catch (err) {
    if (isInvalidUuidError(err)) return null;
    throw err;
  }
}

/** Approved comments for a live public post, oldest first (threading is client-side). */
export async function listPublicComments(
  postId: string,
  limit: number,
  offset: number
): Promise<CommentRow[] | null> {
  const post = await findPublicPost(postId);
  if (!post) return null;
  const res = await db.query(
    `SELECT ${COMMENT_SELECT} ${COMMENT_JOINS}
     WHERE c.post_id = $1 AND c.status = 'approved'
     ORDER BY c.created_at ASC LIMIT ${limit} OFFSET ${offset}`,
    [postId]
  );
  return res.rows as CommentRow[];
}

export async function createComment(input: {
  postId: string;
  userId: string;
  body: unknown;
  parentId?: unknown;
  isSuperAdmin: boolean;
}): Promise<ServiceResult<CommentRow>> {
  const body = sanitizePlainText(input.body);
  if (!body) return { ok: false, status: 400, message: 'Comment body is required' };
  if (body.length > COMMENT_BODY_MAX) return { ok: false, status: 400, message: 'Comment is too long (max 2000 characters)' };
  const post = await findPublicPost(input.postId);
  if (!post) return { ok: false, status: 404, message: 'Post not found' };
  let parentId: string | null = null;
  if (input.parentId !== undefined && input.parentId !== null && input.parentId !== '') {
    if (typeof input.parentId !== 'string' || !isUuidLike(input.parentId)) {
      return { ok: false, status: 400, message: 'Invalid parent comment' };
    }
    parentId = input.parentId;
    const parent = await db.query('SELECT post_id FROM vartalekh_comments WHERE id = $1', [parentId]);
    if (!parent.rows.length || String(parent.rows[0].post_id) !== input.postId) {
      return { ok: false, status: 400, message: 'Invalid parent comment' };
    }
  }
  const status: CommentStatus = input.isSuperAdmin || input.userId === post.author_id ? 'approved' : 'pending';
  const res = await db.query(
    `INSERT INTO vartalekh_comments (post_id, author_id, parent_id, body, status)
     VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [input.postId, input.userId, parentId, body, status]
  );
  const row = await findCommentRow(String((res.rows[0] as Record<string, unknown>).id));
  if (!row) return { ok: false, status: 500, message: 'Could not load created comment' };
  await VartalekhService.logSystem('info', 'vartalekh.comments', `comment.created:${row.id}`);
  if (status === 'pending') scheduleCommentAutoReview(row.id, body);
  return { ok: true, data: row };
}

export async function deleteComment(
  commentId: string,
  requester: { userId: string; isSuperAdmin: boolean }
): Promise<ServiceResult<{ id: string }>> {
  let res;
  try {
    res = await db.query(
      `SELECT c.author_id, p.author_id AS post_author_id FROM vartalekh_comments c
       JOIN vartalekh_posts p ON p.id = c.post_id WHERE c.id = $1`,
      [commentId]
    );
  } catch (err) {
    if (isInvalidUuidError(err)) return { ok: false, status: 404, message: 'Comment not found' };
    throw err;
  }
  if (!res.rows.length) return { ok: false, status: 404, message: 'Comment not found' };
  const row = res.rows[0] as Record<string, unknown>;
  const allowed =
    requester.isSuperAdmin ||
    String(row.author_id) === requester.userId ||
    String(row.post_author_id) === requester.userId;
  if (!allowed) return { ok: false, status: 403, message: 'Forbidden' };
  await db.query('DELETE FROM vartalekh_comments WHERE id = $1', [commentId]);
  await VartalekhService.logSystem('info', 'vartalekh.comments', `comment.deleted:${commentId}`);
  return { ok: true, data: { id: commentId } };
}

/** Superadmin moderation queue (admin console tab). */
export async function listDashboardComments(
  status: string,
  limit: number,
  offset: number
): Promise<CommentRow[]> {
  const params: unknown[] = [];
  let where = '1 = 1';
  if (status !== 'all') {
    params.push(status);
    where += ` AND c.status = $${params.length}`;
  }
  const res = await db.query(
    `SELECT ${COMMENT_SELECT}, p.title AS post_title
     ${COMMENT_JOINS} JOIN vartalekh_posts p ON p.id = c.post_id
     WHERE ${where} ORDER BY c.created_at DESC LIMIT ${limit} OFFSET ${offset}`,
    params
  );
  return res.rows as CommentRow[];
}

export async function moderateComment(
  commentId: string,
  status: CommentStatus
): Promise<ServiceResult<{ id: string; status: CommentStatus }>> {
  let res;
  try {
    res = await db.query(
      `UPDATE vartalekh_comments SET status = $1, updated_at = CURRENT_TIMESTAMP
       WHERE id = $2 RETURNING id, status`,
      [status, commentId]
    );
  } catch (err) {
    if (isInvalidUuidError(err)) return { ok: false, status: 404, message: 'Comment not found' };
    throw err;
  }
  if (!res.rows.length) return { ok: false, status: 404, message: 'Comment not found' };
  await VartalekhService.logSystem('info', 'vartalekh.comments', `comment.moderated:${status}:${commentId}`);
  return { ok: true, data: { id: commentId, status } };
}
