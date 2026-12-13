/**
 * NASVEN VartaLekh published-post pending review (audit P0-1).
 * Author edits to a live Published post are captured in
 * vartalekh_post_pending_versions (service.updatePost); a superadmin then
 * approves (pending becomes live) or rejects (pending discarded, live
 * version untouched). Public reads never see the pending table.
 */

import { db } from '../../core/db/pool';
import { VartalekhService, type ServiceResult } from './service';
import { broadcastVartalekhRealtime } from './realtime';
import { syncPostTags } from './tags.service';
import { isInvalidUuidError } from './utils';

export type ReviewDecision = 'approve' | 'reject';

export async function reviewPendingPost(
  id: string,
  decision: ReviewDecision,
  expectedUpdatedAt?: unknown
): Promise<ServiceResult<{ id: string; decision: string }>> {
  let pendingRes;
  try {
    pendingRes = await db.query('SELECT * FROM vartalekh_post_pending_versions WHERE post_id = $1', [id]);
  } catch (err) {
    if (isInvalidUuidError(err)) return { ok: false, status: 404, message: 'No pending review for this post' };
    throw err;
  }
  if (!pendingRes.rows.length) return { ok: false, status: 404, message: 'No pending review for this post' };
  const p = pendingRes.rows[0] as Record<string, unknown>;
  // AI auto-review guard: only swap the exact version that was reviewed.
  if (expectedUpdatedAt !== undefined && String(p.updated_at ?? '') !== String(expectedUpdatedAt)) {
    return { ok: false, status: 409, message: 'Pending version changed during review' };
  }

  if (decision === 'reject') {
    await db.query('DELETE FROM vartalekh_post_pending_versions WHERE post_id = $1', [id]);
    await VartalekhService.logSystem('info', 'vartalekh.posts', `post.review_rejected:${id}`);
    return { ok: true, data: { id, decision: 'rejected' } };
  }

  try {
    await db.query(
      `UPDATE vartalekh_posts
       SET title = $1, content = $2, excerpt = $3, cover_image_url = $4, slug = $5,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $6`,
      [p.title, p.content, p.excerpt ?? null, p.cover_image_url ?? null, p.slug, id]
    );
  } catch (err) {
    // Another post took the pending slug meanwhile: keep the pending
    // version for the admin to fix instead of losing the edit.
    if ((err as { code?: string })?.code === '23505') {
      return { ok: false, status: 409, message: 'Slug already in use; pending review kept' };
    }
    throw err;
  }
  // Pending tag set (if the edit carried one) swaps in with the content.
  if (typeof p.tags === 'string' && p.tags) {
    try {
      const parsed = JSON.parse(p.tags) as unknown;
      if (Array.isArray(parsed)) {
        await syncPostTags(id, parsed.filter((t): t is string => typeof t === 'string'));
      }
    } catch {
      /* malformed stored tag JSON: keep live tags rather than failing approval */
    }
  }
  await db.query('DELETE FROM vartalekh_post_pending_versions WHERE post_id = $1', [id]);
  await VartalekhService.logSystem('info', 'vartalekh.posts', `post.review_approved:${id}`);
  broadcastVartalekhRealtime({ type: 'post.updated', postId: id });
  return { ok: true, data: { id, decision: 'approved' } };
}
