/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrologer Marketplace — Profile, Discovery & Admin service.
 *
 * Rule 12 compliant (< 250 lines). Every query filters by org_id (Rule 10).
 */

import { db } from '../../core/db/pool';
import { AstrologerServiceError } from './astrologers.errors';
import type {
  AdminAstrologerPatch,
  AstrologerProfileInput,
  AstrologerReviewRow,
  AstrologerRow,
  AstrologerServiceRow,
  DiscoveryFilters,
} from './astrologers.types';

function toAstrologer(row: AstrologerRow): AstrologerRow {
  return {
    ...row,
    experience_years: Number(row.experience_years),
    commission_percent: Number(row.commission_percent),
    timezone_offset: Number(row.timezone_offset),
    avg_rating: row.avg_rating === null || row.avg_rating === undefined ? null : Number(row.avg_rating),
    review_count: Number(row.review_count || 0),
    min_fee_paise:
      row.min_fee_paise === null || row.min_fee_paise === undefined ? null : Number(row.min_fee_paise),
  };
}

const PROFILE_COLUMNS = `a.*,
  (SELECT ROUND(AVG(r.rating)::numeric, 1)
     FROM astrology_reviews r
    WHERE r.astrologer_id = a.id AND r.is_published = TRUE AND r.org_id = a.org_id) AS avg_rating,
  (SELECT COUNT(*)
     FROM astrology_reviews r
    WHERE r.astrologer_id = a.id AND r.is_published = TRUE AND r.org_id = a.org_id) AS review_count,
  (SELECT MIN(s.fee_paise)
     FROM astrologer_services s
    WHERE s.astrologer_id = a.id AND s.is_active = TRUE AND s.org_id = a.org_id) AS min_fee_paise`;

const SPECIALTY_ALIASES: Record<string, string[]> = {
  vivah: ['vivah', 'विवाह', 'विवाह एवं मिलान'],
  prem: ['prem', 'प्रेम', 'प्रेम एवं संबंध'],
  career: ['career', 'करियर', 'करियर एवं व्यवसाय'],
  business: ['business', 'व्यवसाय', 'करियर एवं व्यवसाय'],
  health: ['health', 'स्वास्थ्य'],
  vastu: ['vastu', 'वास्तु', 'वास्तु व गृह'],
  muhurat: ['muhurat', 'मुहूर्त'],
};

function expandSpecialtyFilter(raw: string): string[] {
  const key = raw.trim().toLowerCase();
  if (!key) return [];
  return SPECIALTY_ALIASES[key] ?? [key];
}

export async function listPublicAstrologers(
  orgId: string,
  filters: DiscoveryFilters
): Promise<AstrologerRow[]> {
  const specialtyTerms = expandSpecialtyFilter(filters.specialty || '');
  const res = await db.query<AstrologerRow>(
    `SELECT ${PROFILE_COLUMNS}
       FROM astrologers a
      WHERE a.org_id = $1
        AND a.is_active = TRUE
        AND a.kyc_status = 'VERIFIED'
        AND (cardinality($2::text[]) = 0 OR EXISTS (
              SELECT 1 FROM unnest(a.specialties) AS sp
               WHERE LOWER(sp) = ANY($2::text[])
            ))
        AND ($3 = '' OR $3 = ANY(a.languages))
        AND ($4::bigint = 0 OR EXISTS (
              SELECT 1 FROM astrologer_services s
               WHERE s.astrologer_id = a.id AND s.is_active = TRUE AND s.fee_paise <= $4
            ))
        AND ($5 = '' OR a.display_name ILIKE '%' || $5 || '%' ESCAPE '\'
             OR COALESCE(a.bio, '') ILIKE '%' || $5 || '%' ESCAPE '\')
      ORDER BY a.experience_years DESC, a.created_at DESC
      LIMIT $6 OFFSET $7`,
    [
      orgId,
      specialtyTerms,
      filters.language || '',
      filters.maxFeePaise || 0,
      (filters.query || '').replace(/[\\%_]/g, '\\$&'),
      filters.limit,
      filters.offset,
    ]
  );
  return res.rows.map(toAstrologer);
}

export async function getPublicAstrologer(
  orgId: string,
  astrologerId: string
): Promise<{
  astrologer: AstrologerRow;
  services: AstrologerServiceRow[];
  reviews: AstrologerReviewRow[];
}> {
  const profile = await db.query<AstrologerRow>(
    `SELECT ${PROFILE_COLUMNS}
       FROM astrologers a
      WHERE a.org_id = $1 AND a.id = $2 AND a.is_active = TRUE AND a.kyc_status = 'VERIFIED'
      LIMIT 1`,
    [orgId, astrologerId]
  );
  const astrologer = profile.rows[0];
  if (!astrologer) {
    throw new AstrologerServiceError('ASTROLOGER_NOT_FOUND', 'Astrologer not found.', 404);
  }

  const [services, reviews] = await Promise.all([
    db.query<AstrologerServiceRow>(
      `SELECT * FROM astrologer_services
        WHERE org_id = $1 AND astrologer_id = $2 AND is_active = TRUE
        ORDER BY sort_order ASC, fee_paise ASC
        LIMIT 50`,
      [orgId, astrologerId]
    ),
    db.query<AstrologerReviewRow>(
      `SELECT id, org_id, appointment_id, astrologer_id, rating, comment,
              is_published, created_at
         FROM astrology_reviews
        WHERE org_id = $1 AND astrologer_id = $2 AND is_published = TRUE
        ORDER BY created_at DESC
        LIMIT 10`,
      [orgId, astrologerId]
    ),
  ]);

  return {
    astrologer: toAstrologer(astrologer),
    services: services.rows.map((s) => ({ ...s, fee_paise: Number(s.fee_paise) })),
    reviews: reviews.rows,
  };
}

export async function getAstrologerByUserId(
  orgId: string,
  userId: string
): Promise<AstrologerRow | null> {
  const res = await db.query<AstrologerRow>(
    'SELECT * FROM astrologers WHERE org_id = $1 AND user_id = $2 LIMIT 1',
    [orgId, userId]
  );
  return res.rows[0] ? toAstrologer(res.rows[0]) : null;
}

export async function requireAstrologerByUserId(
  orgId: string,
  userId: string
): Promise<AstrologerRow> {
  const astrologer = await getAstrologerByUserId(orgId, userId);
  if (!astrologer) {
    throw new AstrologerServiceError(
      'ASTROLOGER_PROFILE_REQUIRED',
      'कृपया पहले अपनी ज्योतिषी प्रोफ़ाइल बनाएँ।',
      404
    );
  }
  return astrologer;
}

export async function upsertAstrologerProfile(
  orgId: string,
  userId: string,
  input: AstrologerProfileInput
): Promise<AstrologerRow> {
  const res = await db.query<AstrologerRow>(
    `INSERT INTO astrologers
       (org_id, user_id, display_name, bio, experience_years, languages, specialties)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (org_id, user_id) DO UPDATE SET
       display_name = EXCLUDED.display_name,
       bio = EXCLUDED.bio,
       experience_years = EXCLUDED.experience_years,
       languages = EXCLUDED.languages,
       specialties = EXCLUDED.specialties,
       kyc_status = CASE
         WHEN astrologers.kyc_status = 'REJECTED' THEN 'PENDING'
         ELSE astrologers.kyc_status
       END,
       updated_at = CURRENT_TIMESTAMP
     RETURNING *`,
    [
      orgId,
      userId,
      input.displayName,
      input.bio || null,
      input.experienceYears || 0,
      input.languages && input.languages.length ? input.languages : ['hi'],
      input.specialties || [],
    ]
  );
  return toAstrologer(res.rows[0]);
}

export async function listAdminAstrologers(
  orgId: string,
  status?: string
): Promise<AstrologerRow[]> {
  const filtered = Boolean(status && status !== 'ALL');
  const res = await db.query<AstrologerRow>(
    `SELECT ${PROFILE_COLUMNS}
       FROM astrologers a
      WHERE a.org_id = $1 ${filtered ? 'AND a.kyc_status = $2' : ''}
      ORDER BY a.created_at DESC
      LIMIT 100`,
    filtered ? [orgId, status] : [orgId]
  );
  return res.rows.map(toAstrologer);
}

export async function updateAdminAstrologer(
  orgId: string,
  astrologerId: string,
  patch: AdminAstrologerPatch
): Promise<AstrologerRow> {
  const res = await db.query<AstrologerRow>(
    `UPDATE astrologers
        SET kyc_status = COALESCE($3, kyc_status),
            commission_percent = COALESCE($4, commission_percent),
            is_active = COALESCE($5, is_active),
            updated_at = CURRENT_TIMESTAMP
      WHERE org_id = $1 AND id = $2
      RETURNING *`,
    [
      orgId,
      astrologerId,
      patch.kycStatus ?? null,
      patch.commissionPercent ?? null,
      patch.isActive ?? null,
    ]
  );
  if (!res.rows[0]) {
    throw new AstrologerServiceError('ASTROLOGER_NOT_FOUND', 'Astrologer not found.', 404);
  }
  return toAstrologer(res.rows[0]);
}
