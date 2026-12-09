/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrologer Marketplace — yajaman reviews (one per completed appointment).
 *
 * Rule 10: every query filters by org_id. Rule 12: file stays < 250 lines.
 * The parser lives here (not in astrologers.validation.ts) so that file stays
 * under the Rule 12 limit too.
 */

import { db } from '../../core/db/pool';
import { AstrologerServiceError } from './astrologers.errors';
import type { AstrologerReviewRow } from './astrologers.types';
import type { ParseResult } from './astrologers.validation';

export interface ReviewInput {
  rating: number;
  comment: string | null;
}

export function parseReviewInput(body: unknown): ParseResult<ReviewInput> {
  const b = (body || {}) as Record<string, unknown>;
  const rating = Number(b.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { ok: false, code: 'INVALID_RATING', message: 'rating must be an integer between 1 and 5.' };
  }
  const comment = typeof b.comment === 'string' ? b.comment.trim().slice(0, 1000) : '';
  return { ok: true, value: { rating, comment: comment || null } };
}

interface ReviewableAppointment {
  user_id: string | null;
  status: string;
  astrologer_id: string | null;
}

export async function upsertAstrologerReview(
  orgId: string,
  userId: string,
  appointmentId: string,
  input: ReviewInput
): Promise<AstrologerReviewRow> {
  const apptRes = await db.query<ReviewableAppointment>(
    `SELECT user_id, status, astrologer_id
       FROM astrology_appointments
      WHERE org_id = $1 AND id = $2
      LIMIT 1`,
    [orgId, appointmentId]
  );
  const appt = apptRes.rows[0];
  if (!appt || appt.user_id !== userId) {
    throw new AstrologerServiceError(
      'APPOINTMENT_NOT_FOUND',
      'यह अपॉइंटमेंट आपके खाते से जुड़ा नहीं है।',
      404
    );
  }
  if (appt.status !== 'COMPLETED') {
    throw new AstrologerServiceError(
      'REVIEW_NOT_ALLOWED',
      'केवल पूर्ण (COMPLETED) परामर्श की समीक्षा दी जा सकती है।',
      403
    );
  }
  if (!appt.astrologer_id) {
    throw new AstrologerServiceError(
      'REVIEW_NOT_ALLOWED',
      'इस परामर्श में किसी ज्योतिषी जुड़ा नहीं है।',
      400
    );
  }

  const res = await db.query<AstrologerReviewRow>(
    `INSERT INTO astrology_reviews (org_id, appointment_id, astrologer_id, user_id, rating, comment)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (appointment_id) DO UPDATE SET
       rating = EXCLUDED.rating,
       comment = EXCLUDED.comment
     RETURNING *`,
    [orgId, appointmentId, appt.astrologer_id, userId, input.rating, input.comment]
  );
  return res.rows[0];
}

export interface AdminReviewRow extends AstrologerReviewRow {
  astrologer_name: string;
  appointment_token: string;
}

export async function listAdminReviews(
  orgId: string,
  filters: { astrologerId?: string; published?: boolean }
): Promise<AdminReviewRow[]> {
  const conditions: string[] = ['r.org_id = $1'];
  const params: unknown[] = [orgId];
  if (filters.astrologerId) {
    params.push(filters.astrologerId);
    conditions.push(`r.astrologer_id = $${params.length}`);
  }
  if (filters.published !== undefined) {
    params.push(filters.published);
    conditions.push(`r.is_published = $${params.length}`);
  }
  const res = await db.query<AdminReviewRow>(
    `SELECT r.*, a.display_name AS astrologer_name, ap.token AS appointment_token
       FROM astrology_reviews r
       JOIN astrologers a ON a.id = r.astrologer_id
       JOIN astrology_appointments ap ON ap.id = r.appointment_id
      WHERE ${conditions.join(' AND ')}
      ORDER BY r.created_at DESC
      LIMIT 200`,
    params
  );
  return res.rows;
}

export async function setAdminReviewPublished(
  orgId: string,
  reviewId: string,
  isPublished: boolean
): Promise<AstrologerReviewRow> {
  const res = await db.query<AstrologerReviewRow>(
    `UPDATE astrology_reviews
        SET is_published = $3
      WHERE org_id = $1 AND id = $2
      RETURNING *`,
    [orgId, reviewId, isPublished]
  );
  if (!res.rows[0]) {
    throw new AstrologerServiceError('REVIEW_NOT_FOUND', 'समीक्षा नहीं मिली।', 404);
  }
  return res.rows[0];
}
