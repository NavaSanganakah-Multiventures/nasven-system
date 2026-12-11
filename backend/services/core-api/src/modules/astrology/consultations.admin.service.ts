/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology Consultancy — Razorpay Payment & Admin Management Service
 * Rule 12 compliant (< 250 lines).
 */

import { db } from '../../core/db/pool';
import { createOneTimeOrder, verifyCheckoutPayment } from '../payments/orders.service';
import type { AdminUpdateAppointmentInput, AppointmentRow } from './consultations.types';
import { ConsultationServiceError } from './consultations.errors';
import { notifyAppointmentConfirmed } from './consultations.notify';
import { notifyBookingConfirmed } from './notifications.service';
import { generateMeetingLink } from './astrologers.booking.service';

/** True when the date+slot (+astrologer) is already CONFIRMED by another appointment. */
async function findSlotClash(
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

export async function createAppointmentCheckout(
  orgId: string,
  appointmentId: string,
  token: string
) {
  const res = await db.query<AppointmentRow>(
    `SELECT a.*, COALESCE(s.product_code, ags.product_code) AS product_code
       FROM astrology_appointments a
       LEFT JOIN astrology_consultation_services s ON s.id = a.service_id
       LEFT JOIN astrologer_services ags ON ags.id = a.astrologer_service_id
      WHERE a.org_id = $1 AND a.id = $2
      LIMIT 1`,
    [orgId, appointmentId]
  );
  const appt = res.rows[0];
  if (!appt || appt.token.toUpperCase() !== token.trim().toUpperCase()) {
    throw new ConsultationServiceError('APPOINTMENT_NOT_FOUND', 'Appointment not found.', 404);
  }
  if (appt.payment_status === 'PAID') {
    throw new ConsultationServiceError('ALREADY_PAID', 'This consultation is already paid.', 400);
  }
  if (Number(appt.fee_paise) <= 0) {
    throw new ConsultationServiceError('FREE_CONSULTATION', 'No payment is required for this request.', 400);
  }
  if (!appt.product_code) {
    throw new ConsultationServiceError(
      'PAYMENT_NOT_CONFIGURED',
      'This consultation is not linked to an online payment product yet. Please contact support.',
      503
    );
  }

  const order = await createOneTimeOrder({
    orgId,
    userId: appt.user_id ?? undefined,
    productCode: appt.product_code,
    notes: { source: 'astrology_consultation', appointmentId: appt.id, token: appt.token },
    account: 'astrology',
  });

  await db.query(
    `UPDATE astrology_appointments
        SET order_id = $3, updated_at = CURRENT_TIMESTAMP
      WHERE org_id = $1 AND id = $2`,
    [orgId, appt.id, order.orderRef]
  );
  return order;
}

export async function verifyAppointmentPayment(
  orgId: string,
  appointmentId: string,
  token: string,
  payment: { razorpayOrderId: string; razorpayPaymentId: string; razorpaySignature: string }
): Promise<AppointmentRow> {
  const res = await db.query<AppointmentRow>(
    `SELECT a.*, COALESCE(s.product_code, ags.product_code) AS product_code
       FROM astrology_appointments a
       LEFT JOIN astrology_consultation_services s ON s.id = a.service_id
       LEFT JOIN astrologer_services ags ON ags.id = a.astrologer_service_id
      WHERE a.org_id = $1 AND a.id = $2
      LIMIT 1`,
    [orgId, appointmentId]
  );
  const appt = res.rows[0];
  if (!appt || appt.token.toUpperCase() !== token.trim().toUpperCase()) {
    throw new ConsultationServiceError('APPOINTMENT_NOT_FOUND', 'Appointment not found.', 404);
  }
  if (!appt.order_id) {
    throw new ConsultationServiceError(
      'NO_PENDING_ORDER',
      'Please initiate consultation checkout before verifying payment.',
      400
    );
  }
  if (Number(appt.fee_paise) <= 0) {
    throw new ConsultationServiceError('FREE_CONSULTATION', 'No payment is required for this consultation.', 400);
  }
  if (!appt.product_code) {
    throw new ConsultationServiceError(
      'PAYMENT_NOT_CONFIGURED',
      'This consultation is not linked to an online payment product yet. Please contact support.',
      503
    );
  }

  const orderRes = await db.query<{
    id: string;
    razorpay_order_id: string | null;
    product_ref: string;
    amount_paise: string | number;
  }>(
    `SELECT id, razorpay_order_id, product_ref, amount_paise
       FROM razorpay_orders
      WHERE id = $1 AND org_id = $2
      LIMIT 1`,
    [appt.order_id, orgId]
  );
  const ord = orderRes.rows[0];
  if (
    !ord?.razorpay_order_id ||
    ord.razorpay_order_id !== payment.razorpayOrderId ||
    ord.product_ref !== appt.product_code ||
    Number(ord.amount_paise) < Number(appt.fee_paise)
  ) {
    throw new ConsultationServiceError('ORDER_MISMATCH', 'Payment order does not match appointment.', 400);
  }

  const verified = await verifyCheckoutPayment({ ...payment, account: 'astrology' });
  if (verified.orderRef !== appt.order_id || verified.productCode !== appt.product_code) {
    throw new ConsultationServiceError('ORDER_MISMATCH', 'Verified payment does not match appointment.', 400);
  }

  const clash = await findSlotClash(orgId, appt.preferred_date, appt.preferred_slot, appt.id, appt.astrologer_id ?? null);
  const confirmNow = appt.status === 'PENDING' && !clash;

  const updatePaid = (confirm: boolean) =>
    db.query<AppointmentRow>(
      `UPDATE astrology_appointments SET payment_status = 'PAID',
          status = CASE WHEN $3::boolean THEN 'CONFIRMED' ELSE status END,
          confirmed_at = CASE WHEN $3::boolean THEN COALESCE(confirmed_at, CURRENT_TIMESTAMP) ELSE confirmed_at END,
          meeting_link = CASE WHEN $3::boolean AND meeting_link IS NULL THEN $4 ELSE meeting_link END,
          admin_notes = CASE WHEN $3::boolean OR status <> 'PENDING' THEN admin_notes
            ELSE COALESCE(admin_notes, 'Payment captured after selected slot filled; team will assign an alternate slot.') END,
          updated_at = CURRENT_TIMESTAMP
        WHERE org_id = $1 AND id = $2 RETURNING *`,
      [orgId, appt.id, confirm, generateMeetingLink(appt.token)]
    );
  const slotErr = () => new ConsultationServiceError('SLOT_UNAVAILABLE', 'This slot was just booked by another appointment.', 409);
  const updated = await updatePaid(confirmNow).catch((err: unknown) => {
    if ((err as { code?: string })?.code !== '23505') throw err;
    if (confirmNow) return updatePaid(false).catch((e: unknown) => { throw (e as { code?: string })?.code === '23505' ? slotErr() : e; });
    throw slotErr();
  });
  const row = { ...updated.rows[0], fee_paise: Number(updated.rows[0].fee_paise) };
  void notifyAppointmentConfirmed(row);
  if (row.user_id) void notifyBookingConfirmed(row);
  return row;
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
