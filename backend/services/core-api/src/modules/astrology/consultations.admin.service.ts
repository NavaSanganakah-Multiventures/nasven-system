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

export async function createAppointmentCheckout(
  orgId: string,
  appointmentId: string,
  token: string
) {
  const res = await db.query<AppointmentRow>(
    `SELECT a.*, s.product_code
       FROM astrology_appointments a
       LEFT JOIN astrology_consultation_services s ON s.id = a.service_id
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
  if (Number(appt.fee_paise) <= 0 || !appt.product_code) {
    throw new ConsultationServiceError('FREE_CONSULTATION', 'No payment is required for this request.', 400);
  }

  const order = await createOneTimeOrder({
    orgId,
    userId: appt.user_id ?? undefined,
    productCode: appt.product_code,
    notes: { source: 'astrology_consultation', appointmentId: appt.id, token: appt.token },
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
    `SELECT * FROM astrology_appointments WHERE org_id = $1 AND id = $2 LIMIT 1`,
    [orgId, appointmentId]
  );
  const appt = res.rows[0];
  if (!appt || appt.token.toUpperCase() !== token.trim().toUpperCase()) {
    throw new ConsultationServiceError('APPOINTMENT_NOT_FOUND', 'Appointment not found.', 404);
  }

  const verified = await verifyCheckoutPayment(payment);
  if (appt.order_id && verified.orderRef !== appt.order_id) {
    throw new ConsultationServiceError('ORDER_MISMATCH', 'Payment order does not match appointment.', 400);
  }

  const updated = await db.query<AppointmentRow>(
    `UPDATE astrology_appointments
        SET payment_status = 'PAID',
            status = CASE WHEN status = 'PENDING' THEN 'CONFIRMED' ELSE status END,
            confirmed_at = COALESCE(confirmed_at, CURRENT_TIMESTAMP),
            updated_at = CURRENT_TIMESTAMP
      WHERE org_id = $1 AND id = $2
      RETURNING *`,
    [orgId, appt.id]
  );
  const row = { ...updated.rows[0], fee_paise: Number(updated.rows[0].fee_paise) };
  void notifyAppointmentConfirmed(row);
  return row;
}

export async function listAdminAppointments(
  orgId: string,
  status?: string
): Promise<AppointmentRow[]> {
  const hasFilter = Boolean(status && status !== 'ALL');
  const res = await db.query<AppointmentRow>(
    `SELECT a.*, s.slug AS service_slug, s.title AS service_title, s.duration_minutes
       FROM astrology_appointments a
       LEFT JOIN astrology_consultation_services s ON s.id = a.service_id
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
    const clash = await db.query<{ id: string }>(
      `SELECT id FROM astrology_appointments
        WHERE org_id = $1 AND preferred_date = $2 AND preferred_slot = $3
          AND status = 'CONFIRMED' AND id <> $4
        LIMIT 1`,
      [orgId, nextDate, nextSlot, appointmentId]
    );
    if (clash.rows[0]) {
      throw new ConsultationServiceError('SLOT_UNAVAILABLE', 'Slot is already confirmed for another appointment.', 409);
    }
  }

  const nextConfirmAt =
    nextStatus === 'CONFIRMED' && !cur.confirmed_at ? new Date().toISOString() : null;

  const updated = await db.query<AppointmentRow>(
    `UPDATE astrology_appointments
        SET status = $3,
            preferred_date = $4,
            preferred_slot = $5,
            meeting_link = $6,
            admin_notes = $7,
            confirmed_at = COALESCE(confirmed_at, $8::timestamptz),
            updated_at = CURRENT_TIMESTAMP
      WHERE org_id = $1 AND id = $2
      RETURNING *`,
    [
      orgId,
      appointmentId,
      nextStatus,
      nextDate,
      nextSlot,
      patch.meetingLink !== undefined ? patch.meetingLink : cur.meeting_link,
      patch.adminNotes !== undefined ? patch.adminNotes : cur.admin_notes,
      nextConfirmAt,
    ]
  );
  const row = { ...updated.rows[0], fee_paise: Number(updated.rows[0].fee_paise) };
  if (patch.status || patch.meetingLink || patch.preferredDate || patch.preferredSlot) {
    void notifyAppointmentConfirmed(row);
  }
  return row;
}
