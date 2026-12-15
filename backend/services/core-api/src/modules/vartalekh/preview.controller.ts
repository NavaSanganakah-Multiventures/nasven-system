/**
 * NASVEN VartaLekh preview-token controller — owner/superadmin mint and
 * revoke expiring per-post preview links (routes.ts auth applies).
 */

import { Context } from 'hono';
import { fail } from './http-helpers';
import { VartalekhService } from './service';
import { createPreviewToken, revokePreviewToken } from './preview.service';
import { canManagePost } from './utils';

/** POST /posts/:id/preview-token {expires_hours?} — raw token returned once. */
export async function createPostPreviewToken(c: Context) {
  const user = c.get('user');
  const postId = c.req.param('id') ?? '';
  const current = await VartalekhService.getPostAuthorAndStatus(postId);
  if (!current) return fail(c, 404, 'Post not found');
  const isAdmin = await VartalekhService.resolveSuperAdmin(user);
  if (!canManagePost({ userId: String(user.userId), isSuperAdminVerified: isAdmin }, current.author_id)) {
    return fail(c, 403, 'Forbidden');
  }
  const body = await c.req.json<Record<string, any>>().catch(() => ({} as Record<string, any>));
  const result = await createPreviewToken(postId, String(user.userId), body?.expires_hours);
  if (!result.ok || !result.data) return fail(c, result.status ?? 400, result.message || 'Could not create preview token');
  return c.json(result.data, 201);
}

/** DELETE /posts/:id/preview-tokens/:tokenId — owner/superadmin revoke. */
export async function revokePostPreviewToken(c: Context) {
  const user = c.get('user');
  const result = await revokePreviewToken(c.req.param('id') ?? '', c.req.param('tokenId') ?? '', {
    userId: String(user.userId),
    isSuperAdmin: await VartalekhService.resolveSuperAdmin(user),
  });
  if (!result.ok) return fail(c, result.status ?? 400, result.message || 'Could not revoke preview token');
  return c.json({ message: 'Preview token revoked', id: result.data?.id });
}
