/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology Consultancy — Admin appointment listing/updating (extracted from
 * consultations.admin.service.ts for Rule 12; re-exported there).
 */

import { db } from '../../core/db/pool';
import type { AdminUpdateAppointmentInput, AppointmentRow } from './consultations.types';
import { ConsultationServiceError } from './consultations.errors';
import { notifyAppointmentConfirmed } from './consultations.notify';
import { notifyBookingConfirmed } from './notifications.service';
import { generateMeetingLink } from './astrologers.booking.service';

/** True when the date+slot (+astrologer) is already CONFIRMED by another appointment. */
export async function findSlotClash(
  orgId: string,
  date: string,
  slot: string,
  excludeId: string,
  astrologerId: string | null
): Promise<boolean> {
  const res = await db.query<{ id: string }>(
    `SELECT id FROM astrology_appointments
      WHERE org_id = $1 AND preferred_date = $2 AND preferred_slot = $3
        AND status = 'CONFIRMED' AND id <> $4 AND astrologer_id IS NOT DISTINCT FROM $5
      LIMIT 1`,
    [orgId, date, slot, excludeId, astrologerId]
  );
  return Boolean(res.rows[0]);
}

export async function listAdminAppointments(
  orgId: string,
  status?: string
): Promise<AppointmentRow[]> {
  const hasFilter = Boolean(status && status !== 'ALL');
  const res = await db.query<AppointmentRow>(
    `SELECT a.*,
            COALESCE(s.slug, ags.slug) AS service_slug,
            COALESCE(s.title, ags.title) AS service_title,
            COALESCE(s.duration_minutes, ags.duration_minutes) AS duration_minutes,
            COALESCE(s.product_code, ags.product_code) AS product_code,
            ag.display_name AS astrologer_name
       FROM astrology_appointments a
       LEFT JOIN astrology_consultation_services s ON s.id = a.service_id
       LEFT JOIN astrologers ag ON ag.id = a.astrologer_id
       LEFT JOIN astrologer_services ags ON ags.id = a.astrologer_service_id
      WHERE a.org_id = $1 ${hasFilter ? 'AND a.status = $2' : ''}
      ORDER BY a.created_at DESC
      LIMIT 100`,
    hasFilter ? [orgId, status] : [orgId]
  );
  return res.rows.map((r) => ({ ...r, fee_paise: Number(r.fee_paise) }));
}

export async function updateAdminAppointment(
  orgId: string,
  appointmentId: string,
  patch: AdminUpdateAppointmentInput
): Promise<AppointmentRow> {
  const existing = await db.query<AppointmentRow>(
    'SELECT * FROM astrology_appointments WHERE org_id = $1 AND id = $2 LIMIT 1',
    [orgId, appointmentId]
  );
  if (!existing.rows[0]) {
    throw new ConsultationServiceError('APPOINTMENT_NOT_FOUND', 'Appointment not found.', 404);
  }
  const cur = existing.rows[0];
  const nextStatus = patch.status ?? cur.status;
  const nextDate = patch.preferredDate ?? cur.preferred_date;
  const nextSlot = patch.preferredSlot ?? cur.preferred_slot;

  if (nextStatus === 'CONFIRMED') {
    const clash = await findSlotClash(orgId, nextDate, nextSlot, appointmentId, cur.astrologer_id ?? null);
    if (clash) {
      throw new ConsultationServiceError('SLOT_UNAVAILABLE', 'Slot is already confirmed for another appointment.', 409);
    }
  }

  const confirmNow = nextStatus === 'CONFIRMED';
  const nextMeetingLink =
    patch.meetingLink !== undefined
      ? patch.meetingLink
      : cur.meeting_link || (confirmNow ? generateMeetingLink(cur.token) : null);

  const updated = await db.query<AppointmentRow>(
    `UPDATE astrology_appointments
        SET status = $3,
            preferred_date = $4,
            preferred_slot = $5,
            meeting_link = $6,
            admin_notes = $7,
            confirmed_at = CASE WHEN $8::boolean THEN COALESCE(confirmed_at, CURRENT_TIMESTAMP) ELSE confirmed_at END,
            updated_at = CURRENT_TIMESTAMP
      WHERE org_id = $1 AND id = $2
      RETURNING *`,
    [orgId, appointmentId, nextStatus, nextDate, nextSlot, nextMeetingLink,
     patch.adminNotes !== undefined ? patch.adminNotes : cur.admin_notes, confirmNow]
  );
  const row = { ...updated.rows[0], fee_paise: Number(updated.rows[0].fee_paise) };
  if (patch.status || patch.meetingLink || patch.preferredDate || patch.preferredSlot) {
    void notifyAppointmentConfirmed(row);
    if (row.user_id && patch.status === 'CONFIRMED') void notifyBookingConfirmed(row);
  }
  return row;
}
