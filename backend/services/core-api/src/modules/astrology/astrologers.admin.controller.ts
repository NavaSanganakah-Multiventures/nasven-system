/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrologer Marketplace — superadmin verification & commission controller.
 */

import type { Context } from 'hono';
import { failAstrologer, handleAstrologerError } from './astrologers.errors';
import { listAdminAstrologers, updateAdminAstrologer } from './astrologers.service';
import {
  listAdminReviews,
  setAdminReviewPublished,
} from './astrologer-reviews.service';
import { parseAdminPatch, isUuid } from './astrologers.validation';
import { resolveConsultOrgId } from './consultations.service';

const STATUSES = new Set(['ALL', 'PENDING', 'VERIFIED', 'REJECTED', 'SUSPENDED']);

export class AstrologersAdminController {
  public static async list(c: Context) {
    const status = (c.req.query('status') || 'ALL').toUpperCase();
    if (!STATUSES.has(status)) {
      return failAstrologer(c, 400, 'INVALID_STATUS', 'Invalid kycStatus filter.');
    }
    try {
      const orgId = await resolveConsultOrgId();
      const astrologers = await listAdminAstrologers(orgId, status);
      return c.json({ success: true, data: { astrologers } });
    } catch (err) {
      return handleAstrologerError(c, err, 'ADMIN_LIST_FAILED');
    }
  }

  public static async update(c: Context) {
    const id = (c.req.param('id') || '').trim();
    const parsed = parseAdminPatch(await c.req.json<Record<string, any>>().catch(() => null));
    if (!isUuid(id)) return failAstrologer(c, 400, 'INVALID_ID', 'कृपया मान्य ज्योतिषी आईडी भेजें।');
    if (!parsed.ok) return failAstrologer(c, 400, parsed.code, parsed.message);
    try {
      const orgId = await resolveConsultOrgId();
      const astrologer = await updateAdminAstrologer(orgId, id, parsed.value);
      return c.json({ success: true, data: { astrologer } });
    } catch (err) {
      return handleAstrologerError(c, err, 'ADMIN_UPDATE_FAILED');
    }
  }

  public static async listReviews(c: Context) {
    const astrologerId = (c.req.query('astrologerId') || '').trim();
    const publishedQuery = (c.req.query('published') || '').trim();
    if (astrologerId && !isUuid(astrologerId)) {
      return failAstrologer(c, 400, 'INVALID_ID', 'कृपया मान्य ज्योतिषी आईडी भेजें।');
    }
    const published =
      publishedQuery === 'true' ? true : publishedQuery === 'false' ? false : undefined;
    try {
      const orgId = await resolveConsultOrgId();
      const reviews = await listAdminReviews(orgId, {
        astrologerId: astrologerId || undefined,
        published,
      });
      return c.json({ success: true, data: { reviews } });
    } catch (err) {
      return handleAstrologerError(c, err, 'ADMIN_REVIEWS_FAILED');
    }
  }

  public static async updateReview(c: Context) {
    const id = (c.req.param('id') || '').trim();
    const body = (await c.req.json<Record<string, any>>().catch(() => null)) as Record<string, unknown> | null;
    if (!isUuid(id)) {
      return failAstrologer(c, 400, 'INVALID_ID', 'कृपया मान्य समीक्षा आईडी भेजें।');
    }
    if (!body || typeof body.isPublished !== 'boolean') {
      return failAstrologer(c, 400, 'INVALID_PATCH', 'isPublished must be a boolean.');
    }
    try {
      const orgId = await resolveConsultOrgId();
      const review = await setAdminReviewPublished(orgId, id, body.isPublished);
      return c.json({ success: true, data: { review } });
    } catch (err) {
      return handleAstrologerError(c, err, 'ADMIN_REVIEW_UPDATE_FAILED');
    }
  }
}
