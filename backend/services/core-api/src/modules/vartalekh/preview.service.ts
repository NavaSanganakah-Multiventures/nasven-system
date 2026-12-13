/**
 * NASVEN VartaLekh preview tokens — expiring, revocable, per-post sharable
 * links for unpublished drafts. Only SHA-256 hashes are stored; the raw
 * token is returned exactly once at creation.
 */

import { db } from '../../core/db/pool';
import { CryptoEngine } from '../../core/security/crypto';
import { VartalekhService, type ServiceResult } from './service';
import { isInvalidUuidError } from './utils';

export const PREVIEW_DEFAULT_EXPIRY_HOURS = 72;
export const PREVIEW_MAX_EXPIRY_HOURS = 720;

export interface CreatedPreviewToken {
  token_id: string;
  token: string;
  expires_at: string;
}

export async function createPreviewToken(
  postId: string,
  creatorId: string,
  expiresHoursRaw?: unknown
): Promise<ServiceResult<CreatedPreviewToken>> {
  let post;
  try {
    post = await db.query('SELECT id FROM vartalekh_posts WHERE id = $1', [postId]);
  } catch (err) {
    if (isInvalidUuidError(err)) return { ok: false, status: 404, message: 'Post not found' };
    throw err;
  }
  if (!post.rows.length) return { ok: false, status: 404, message: 'Post not found' };
  const parsed = Number.parseInt(String(expiresHoursRaw ?? ''), 10);
  const hours = Number.isFinite(parsed) && parsed >= 1
    ? Math.min(parsed, PREVIEW_MAX_EXPIRY_HOURS)
    : PREVIEW_DEFAULT_EXPIRY_HOURS;
  const token = CryptoEngine.generateSecureToken(32);
  const expiresAt = new Date(Date.now() + hours * 3600_000);
  const res = await db.query(
    `INSERT INTO vartalekh_post_preview_tokens (post_id, token_hash, created_by, expires_at)
     VALUES ($1, $2, $3, $4) RETURNING id, expires_at`,
    [postId, CryptoEngine.sha256(token), creatorId, expiresAt]
  );
  const row = res.rows[0] as Record<string, unknown>;
  await VartalekhService.logSystem('info', 'vartalekh.posts', `post.preview_token_created:${postId}`);
  return {
    ok: true,
    data: {
      token_id: String(row.id),
      token,
      expires_at: new Date(String(row.expires_at)).toISOString(),
    },
  };
}

export async function validatePreviewToken(postId: string, rawToken: string | null | undefined): Promise<boolean> {
  if (!rawToken || !postId) return false;
  const res = await db.query(
    `SELECT id FROM vartalekh_post_preview_tokens
     WHERE post_id = $1 AND token_hash = $2 AND revoked_at IS NULL AND expires_at > CURRENT_TIMESTAMP`,
    [postId, CryptoEngine.sha256(rawToken)]
  );
  return res.rows.length > 0;
}

export async function revokePreviewToken(
  postId: string,
  tokenId: string,
  requester: { userId: string; isSuperAdmin: boolean }
): Promise<ServiceResult<{ id: string }>> {
  let post;
  try {
    post = await db.query('SELECT author_id FROM vartalekh_posts WHERE id = $1', [postId]);
  } catch (err) {
    if (isInvalidUuidError(err)) return { ok: false, status: 404, message: 'Post not found' };
    throw err;
  }
  if (!post.rows.length) return { ok: false, status: 404, message: 'Post not found' };
  const postAuthor = String((post.rows[0] as Record<string, unknown>).author_id);
  if (!requester.isSuperAdmin && postAuthor !== requester.userId) {
    return { ok: false, status: 403, message: 'Forbidden' };
  }
  let res;
  try {
    res = await db.query(
      `UPDATE vartalekh_post_preview_tokens SET revoked_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND post_id = $2 AND revoked_at IS NULL RETURNING id`,
      [tokenId, postId]
    );
  } catch (err) {
    if (isInvalidUuidError(err)) return { ok: false, status: 404, message: 'Preview token not found or already revoked' };
    throw err;
  }
  if (!res.rows.length) return { ok: false, status: 404, message: 'Preview token not found or already revoked' };
  await VartalekhService.logSystem('info', 'vartalekh.posts', `post.preview_token_revoked:${postId}`);
  return { ok: true, data: { id: tokenId } };
}
