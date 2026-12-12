/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology consultation checkout store.
 *
 * Shared reads for checkout and payment verification. The appointment row is
 * deliberately narrow (only the columns checkout/verify use) so a wide
 * `SELECT a.*` never pulls birth details or free-text notes into this path.
 */

import { db } from '../../core/db/pool';
import type { AppointmentRow } from './consultations.types';

const APPT_WITH_PRODUCT = `SELECT a.id, a.org_id, a.service_id, a.astrologer_id,
       a.astrologer_service_id, a.user_id, a.order_id, a.token, a.fee_paise,
       a.currency, a.payment_status, a.status, a.preferred_date, a.preferred_slot,
       COALESCE(s.product_code, ags.product_code) AS product_code,
       COALESCE(s.title, ags.title) AS service_title
     FROM astrology_appointments a
     LEFT JOIN astrology_consultation_services s ON s.id = a.service_id
     LEFT JOIN astrologer_services ags ON ags.id = a.astrologer_service_id
    WHERE a.org_id = $1 AND a.id = $2
    LIMIT 1`;

/**
 * The checkout/verify product reference for an appointment: the service's
 * `product_code` when one is linked, otherwise the appointment id itself.
 * Marketplace services created from the astrologer portal have no
 * `payment_products` row, so the appointment's server-side `fee_paise` is the
 * price authority and the appointment id identifies the order line.
 */
export function orderProductRef(appt: AppointmentRow): string {
  return appt.product_code || `appt_${appt.id}`;
}

/** True when this appointment is priced from its own fee (no catalogue row). */
export function isDirectPriced(appt: AppointmentRow): boolean {
  return !appt.product_code;
}

export async function loadCheckoutAppointment(
  orgId: string,
  appointmentId: string
): Promise<AppointmentRow | undefined> {
  const res = await db.query<AppointmentRow>(APPT_WITH_PRODUCT, [orgId, appointmentId]);
  return res.rows[0];
}

export interface StoredOrder {
  id: string;
  razorpay_order_id: string | null;
  product_ref: string;
  amount_paise: string | number;
  currency: string;
  notes: Record<string, string> | null;
}

/** Reads the order that `appointment.checkout` created for this appointment. */
export async function loadStoredOrder(
  orderRef: string,
  orgId: string
): Promise<StoredOrder | undefined> {
  const res = await db.query<StoredOrder>(
    `SELECT id, razorpay_order_id, product_ref, amount_paise, currency, notes
       FROM razorpay_orders
      WHERE id = $1 AND org_id = $2
      LIMIT 1`,
    [orderRef, orgId]
  );
  return res.rows[0];
}
