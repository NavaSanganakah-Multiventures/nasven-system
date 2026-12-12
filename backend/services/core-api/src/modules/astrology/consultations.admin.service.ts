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
import {
  isDirectPriced,
  loadCheckoutAppointment,
  loadStoredOrder,
  orderProductRef,
} from './consultations.checkout.store';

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

/**
 * Creates (or reuses) the Razorpay order for an appointment. Price is resolved
 * server-side: catalogue price when the service has a `product_code`, the
 * appointment's own `fee_paise` otherwise.
 */
export async function createAppointmentCheckout(
  orgId: string,
  appointmentId: string,
  token: string
) {
  const appt = await loadCheckoutAppointment(orgId, appointmentId);
  if (!appt || appt.token.toUpperCase() !== token.trim().toUpperCase()) {
    throw new ConsultationServiceError('APPOINTMENT_NOT_FOUND', 'Appointment not found.', 404);
  }
  if (appt.payment_status === 'PAID') {
    throw new ConsultationServiceError('ALREADY_PAID', 'This consultation is already paid.', 400);
  }
  if (Number(appt.fee_paise) <= 0) {
    throw new ConsultationServiceError('FREE_CONSULTATION', 'No payment is required for this request.', 400);
  }

  // Server-side amount: the catalogue price for linked products, otherwise the
  // appointment's own fee (astrologer marketplace services). Either way the
  // amount always comes from the database — never from the client. The token is
  // deliberately NOT put in notes: it is the only authorization for the
  // unauthenticated checkout/verify endpoints and must not reach Razorpay.
  const direct = isDirectPriced(appt);
  const order = await createOneTimeOrder({
    orgId,
    userId: appt.user_id ?? undefined,
    productCode: orderProductRef(appt),
    notes: {
      source: 'astrology_consultation',
      appointmentId: appt.id,
      pricing: direct ? 'direct' : 'catalogue',
    },
    account: 'astrology',
    ...(direct
      ? {
          direct: {
            amountPaise: Number(appt.fee_paise),
            name: appt.service_title || 'NASVEN परामर्श',
            currency: appt.currency,
          },
        }
      : {}),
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
  const appt = await loadCheckoutAppointment(orgId, appointmentId);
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

  // The order's stored `notes.appointmentId` (written at checkout) is the
  // authoritative link. Product ref/code must not be recomputed from mutable
  // service columns: linking or unlinking a product between checkout and
  // verify would otherwise reject a payment that was legitimately made.
  const ord = await loadStoredOrder(appt.order_id, orgId);
  const sameAppointment = ord?.notes?.appointmentId === appt.id;
  // Pricing mode is frozen at checkout; older orders fall back to the current
  // service link. Amount is compared exactly for direct-priced orders.
  const pricing = ord?.notes?.pricing ?? (isDirectPriced(appt) ? 'direct' : 'catalogue');
  const amountOk = ord
    ? pricing === 'direct'
      ? Number(ord.amount_paise) === Number(appt.fee_paise)
      : pricing === 'catalogue' && Number(ord.amount_paise) >= Number(appt.fee_paise)
    : false;
  if (
    !ord?.razorpay_order_id ||
    ord.razorpay_order_id !== payment.razorpayOrderId ||
    !sameAppointment ||
    String(ord.currency) !== String(appt.currency) ||
    !amountOk
  ) {
    throw new ConsultationServiceError('ORDER_MISMATCH', 'Payment order does not match appointment.', 400);
  }

  const verified = await verifyCheckoutPayment({ ...payment, account: 'astrology' });
  if (verified.orderRef !== appt.order_id || verified.productCode !== String(ord.product_ref)) {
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
