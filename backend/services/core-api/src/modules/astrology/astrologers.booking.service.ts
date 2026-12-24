/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrologer Marketplace — booking resolver shared by the appointment flow.
 *
 * Validates that the astrologer is VERIFIED + active, the selected service
 * belongs to that astrologer and supports the requested mode, and that the
 * requested slot is actually open before the appointment row is inserted.
 */

import { db } from '../../core/db/pool';
import { env } from '../../core/config/env';
import { assertAstrologerSlotAvailable } from './astrologer-availability.service';
import { AstrologerServiceError } from './astrologers.errors';
import { notifyAppointmentConfirmed } from './consultations.notify';
import { notifyBookingConfirmed } from './notifications.service';
import type { AppointmentRow } from './consultations.types';
import type { AstrologerRow, AstrologerServiceRow, ConsultationMode } from './astrologers.types';

export interface ResolvedAstrologerBooking {
  astrologer: AstrologerRow;
  service: AstrologerServiceRow;
}

export async function resolveAstrologerBooking(
  orgId: string,
  astrologerId: string,
  serviceId: string,
  mode: ConsultationMode,
  date: string,
  slot: string
): Promise<ResolvedAstrologerBooking> {
  const astrologerRes = await db.query<AstrologerRow>(
    `SELECT * FROM astrologers
      WHERE org_id = $1 AND id = $2 AND is_active = TRUE AND kyc_status = 'VERIFIED'
      LIMIT 1`,
    [orgId, astrologerId]
  );
  const astrologer = astrologerRes.rows[0];
  if (!astrologer) {
    throw new AstrologerServiceError(
      'ASTROLOGER_NOT_FOUND',
      'यह ज्योतिषी उपलब्ध नहीं है या सत्यापन लंबित है।',
      404
    );
  }

  const serviceRes = await db.query<AstrologerServiceRow>(
    `SELECT * FROM astrologer_services
      WHERE org_id = $1 AND astrologer_id = $2 AND id = $3 AND is_active = TRUE
      LIMIT 1`,
    [orgId, astrologerId, serviceId]
  );
  const service = serviceRes.rows[0];
  if (!service) {
    throw new AstrologerServiceError('SERVICE_NOT_FOUND', 'चयनित सेवा उपलब्ध नहीं है।', 404);
  }
  const modes = Array.isArray(service.supported_modes) ? service.supported_modes : ['call'];
  if (!modes.includes(mode)) {
    throw new AstrologerServiceError(
      'UNSUPPORTED_MODE',
      'यह सेवा चुने गए माध्यम (कॉल/वीडियो/प्रत्यक्ष) में उपलब्ध नहीं है।',
      400
    );
  }

  await assertAstrologerSlotAvailable(orgId, astrologerId, date, slot);
  return {
    astrologer,
    service: { ...service, fee_paise: Number(service.fee_paise) },
  };
}

/** Stable Jitsi room per appointment token. Self-hosted base can replace it. */
export function generateMeetingLink(token: string): string {
  const room = `NASVEN-${token.replace(/[^A-Za-z0-9-]/g, '')}`;
  return `${env.JITSI_BASE_URL}/${room}`;
}

const APPOINTMENT_SELECT = `a.*,
  COALESCE(s.slug, ags.slug) AS service_slug,
  COALESCE(s.title, ags.title) AS service_title,
  COALESCE(s.duration_minutes, ags.duration_minutes) AS duration_minutes,
  COALESCE(s.product_code, ags.product_code) AS product_code`;

export async function listAstrologerAppointments(
  orgId: string,
  astrologerId: string,
  status?: string
) {
  const filtered = Boolean(status && status !== 'ALL');
  const res = await db.query(
    `SELECT ${APPOINTMENT_SELECT}
       FROM astrology_appointments a
       LEFT JOIN astrology_consultation_services s ON s.id = a.service_id
       LEFT JOIN astrologer_services ags ON ags.id = a.astrologer_service_id
      WHERE a.org_id = $1 AND a.astrologer_id = $2 ${filtered ? 'AND a.status = $3' : ''}
      ORDER BY a.preferred_date ASC, a.preferred_slot ASC
      LIMIT 100`,
    filtered ? [orgId, astrologerId, status] : [orgId, astrologerId]
  );
  return res.rows.map((row) => ({ ...row, fee_paise: Number((row as { fee_paise: unknown }).fee_paise) }));
}

const ALLOWED_TRANSITIONS: Record<string, Set<string>> = {
  PENDING: new Set(['CONFIRMED', 'CANCELLED']),
  CONFIRMED: new Set(['COMPLETED', 'CANCELLED']),
  COMPLETED: new Set(),
  CANCELLED: new Set(),
};

export async function updateAstrologerAppointment(
  orgId: string,
  astrologerId: string,
  appointmentId: string,
  status: 'CONFIRMED' | 'COMPLETED' | 'CANCELLED'
) {
  const existing = await db.query<{ id: string; token: string; status: string }>(
    `SELECT id, token, status FROM astrology_appointments
      WHERE org_id = $1 AND astrologer_id = $2 AND id = $3
      LIMIT 1`,
    [orgId, astrologerId, appointmentId]
  );
  if (!existing.rows[0]) {
    throw new AstrologerServiceError('APPOINTMENT_NOT_FOUND', 'Appointment not found.', 404);
  }
  const currentStatus = existing.rows[0].status;
  if (!ALLOWED_TRANSITIONS[currentStatus]?.has(status)) {
    throw new AstrologerServiceError(
      'INVALID_STATUS_TRANSITION',
      `यह अपॉइंटमेंट ${currentStatus} से ${status} में नहीं बदला जा सकता।`,
      409
    );
  }
  const res = await db.query<AppointmentRow>(
    `UPDATE astrology_appointments
        SET status = $4,
            meeting_link = CASE
              WHEN $4 = 'CONFIRMED' AND meeting_link IS NULL THEN $5
              ELSE meeting_link
            END,
            confirmed_at = CASE
              WHEN $4 = 'CONFIRMED' THEN COALESCE(confirmed_at, CURRENT_TIMESTAMP)
              ELSE confirmed_at
            END,
            updated_at = CURRENT_TIMESTAMP
      WHERE org_id = $1 AND astrologer_id = $2 AND id = $3 AND status = $6
      RETURNING *`,
    [orgId, astrologerId, appointmentId, status, generateMeetingLink(existing.rows[0].token), currentStatus]
  );
  if (!res.rows[0]) {
    throw new AstrologerServiceError(
      'INVALID_STATUS_TRANSITION',
      'यह अपॉइंटमेंट स्थिति अभी बदल चुकी है। कृपया रीफ्रेश करके पुनः प्रयास करें।',
      409
    );
  }
  const row = { ...res.rows[0], fee_paise: Number(res.rows[0].fee_paise) };
  if (status === 'CONFIRMED') {
    void notifyAppointmentConfirmed(row);
    if (row.user_id) void notifyBookingConfirmed(row);
  }
  return row;
}
