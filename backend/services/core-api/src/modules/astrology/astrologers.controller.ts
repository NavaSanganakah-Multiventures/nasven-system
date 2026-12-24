/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrologer Marketplace — public discovery, profile & availability controller.
 */

import type { Context } from 'hono';
import type { AuthenticatedUser } from '../../middlewares/auth.middleware';
import { failAstrologer, handleAstrologerError } from './astrologers.errors';
import { getPublicAstrologer, listPublicAstrologers } from './astrologers.service';
import { getAstrologerAvailability } from './astrologer-availability.service';
import { parseReviewInput, upsertAstrologerReview } from './astrologer-reviews.service';
import { resolveConsultOrgId } from './consultations.service';
import { isValidIsoDate } from './consultations.controller';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function clampInt(raw: string | undefined, fallback: number, min: number, max: number): number {
  const value = Number(raw);
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(value)));
}

export class AstrologersController {
  public static async list(c: Context) {
    const limit = clampInt(c.req.query('limit'), 20, 1, 50);
    const offset = clampInt(c.req.query('offset'), 0, 0, 10_000);
    const maxFee = Number(c.req.query('maxFeePaise') || 0);
    const filters = {
      specialty: (c.req.query('specialty') || '').trim().slice(0, 40),
      language: (c.req.query('language') || '').trim().slice(0, 20),
      maxFeePaise: Number.isFinite(maxFee) && maxFee > 0 ? Math.trunc(maxFee) : 0,
      query: (c.req.query('q') || '').trim().slice(0, 80),
      limit,
      offset,
    };
    try {
      const orgId = await resolveConsultOrgId();
      const astrologers = await listPublicAstrologers(orgId, filters);
      return c.json({ success: true, data: { astrologers, limit, offset } });
    } catch (err) {
      return handleAstrologerError(c, err, 'ASTROLOGERS_LIST_FAILED');
    }
  }

  public static async detail(c: Context) {
    const id = (c.req.param('id') || '').trim();
    if (!UUID_RE.test(id)) {
      return failAstrologer(c, 400, 'INVALID_ID', 'Invalid astrologer id.');
    }
    try {
      const orgId = await resolveConsultOrgId();
      const result = await getPublicAstrologer(orgId, id);
      return c.json({ success: true, data: result });
    } catch (err) {
      return handleAstrologerError(c, err, 'ASTROLOGER_DETAIL_FAILED');
    }
  }

  public static async submitReview(c: Context) {
    const user = c.get('user') as AuthenticatedUser | undefined;
    const userId = user?.userId;
    if (!userId) {
      return failAstrologer(c, 401, 'UNAUTHORIZED', 'Authentication required.');
    }
    const body = (await c.req.json<Record<string, any>>().catch(() => null)) as Record<string, unknown> | null;
    const parsed = parseReviewInput(body);
    if (!parsed.ok) return failAstrologer(c, 400, parsed.code, parsed.message);
    const appointmentId =
      typeof body?.appointmentId === 'string' ? body.appointmentId.trim() : '';
    if (!UUID_RE.test(appointmentId)) {
      return failAstrologer(c, 400, 'INVALID_ID', 'कृपया मान्य अपॉइंटमेंट आईडी भेजें।');
    }
    try {
      const orgId = await resolveConsultOrgId();
      const review = await upsertAstrologerReview(orgId, userId, appointmentId, parsed.value);
      return c.json({ success: true, data: { review } }, 201);
    } catch (err) {
      return handleAstrologerError(c, err, 'REVIEW_SUBMIT_FAILED');
    }
  }

  public static async availability(c: Context) {
    const id = (c.req.param('id') || '').trim();
    const date = (c.req.query('date') || '').trim();
    if (!UUID_RE.test(id)) {
      return failAstrologer(c, 400, 'INVALID_ID', 'Invalid astrologer id.');
    }
    if (!isValidIsoDate(date)) {
      return failAstrologer(c, 400, 'INVALID_DATE', 'date query parameter must use YYYY-MM-DD format.');
    }
    try {
      const orgId = await resolveConsultOrgId();
      const result = await getAstrologerAvailability(orgId, id, date);
      return c.json({ success: true, data: result });
    } catch (err) {
      return handleAstrologerError(c, err, 'AVAILABILITY_FAILED');
    }
  }
}
