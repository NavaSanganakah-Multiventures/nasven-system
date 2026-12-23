/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology Consultancy — Razorpay Payment & Admin Management Service
 * Rule 12 compliant (< 250 lines).
 */

import { db } from '../../core/db/pool';
import { createOneTimeOrder, verifyCheckoutPayment } from '../payments/orders.service';
import type { AppointmentRow } from './consultations.types';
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
import { findSlotClash } from './consultations.admin.appointments';

export { listAdminAppointments, updateAdminAppointment } from './consultations.admin.appointments';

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

  // Server-side amount: the appointment's own fee (astrologer marketplace) or
  // the catalogue price; always from the DB, never the client. The token is
  // deliberately NOT in notes — it is the sole authorization for the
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
  // Idempotent: a retried verify must not re-apply the payment, mint another
  // invoice or send the confirmation mail/push a second time.
  if (appt.payment_status === 'PAID') return { ...appt, fee_paise: Number(appt.fee_paise) };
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

  /** The order's stored `notes.appointmentId` (written at checkout) is the
   * link; pricing mode is frozen at checkout, never recomputed from mutable
   * service columns. Amount compared exactly for direct-priced orders. */
  const ord = await loadStoredOrder(appt.order_id, orgId);
  const pricing = ord?.notes?.pricing ?? (isDirectPriced(appt) ? 'direct' : 'catalogue');
  const amountOk = ord
    ? pricing === 'direct'
      ? Number(ord.amount_paise) === Number(appt.fee_paise)
      : pricing === 'catalogue' && Number(ord.amount_paise) >= Number(appt.fee_paise)
    : false;
  if (
    !ord?.razorpay_order_id ||
    ord.razorpay_order_id !== payment.razorpayOrderId ||
    ord.notes?.appointmentId !== appt.id ||
    String(ord.currency) !== String(appt.currency) ||
    !amountOk
  ) {
    throw new ConsultationServiceError('ORDER_MISMATCH', 'Payment order does not match appointment.', 400);
  }

  const verified = await verifyCheckoutPayment({
    ...payment,
    account: 'astrology',
    userId: appt.user_id ?? undefined,
  });
  if (verified.orderRef !== appt.order_id || verified.productCode !== String(ord.product_ref)) {
    throw new ConsultationServiceError('ORDER_MISMATCH', 'Verified payment does not match appointment.', 400);
  }

  const clash = await findSlotClash(orgId, appt.preferred_date, appt.preferred_slot, appt.id, appt.astrologer_id ?? null);
  const confirmNow = appt.status === 'PENDING' && !clash;
  const slotErr = () => new ConsultationServiceError('SLOT_UNAVAILABLE', 'This slot was just booked by another appointment.', 409);
  const runUpdate = (confirm: boolean) =>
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
  const updated = await runUpdate(confirmNow).catch((err: unknown) => {
    if ((err as { code?: string })?.code !== '23505') throw err;
    if (confirmNow) return runUpdate(false).catch((e: unknown) => { throw (e as { code?: string })?.code === '23505' ? slotErr() : e; });
    throw slotErr();
  });
  const row = { ...updated.rows[0], fee_paise: Number(updated.rows[0].fee_paise) };
  if (row.status === 'CONFIRMED') {
    void notifyAppointmentConfirmed(row);
    if (row.user_id) void notifyBookingConfirmed(row);
  }
  return row;
}
