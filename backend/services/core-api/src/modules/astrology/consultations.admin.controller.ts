/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology Consultancy — Payment Verification & Superadmin Controller
 * Rule 12 compliant (< 250 lines).
 */

import type { Context } from 'hono';
import {
  CONSULTATION_SLOTS,
  VALID_APPOINTMENT_STATUSES,
  type AppointmentStatus,
} from './consultations.types';
import { isValidIsoDate } from './consultations.controller';
import { failConsult, handleConsultError } from './consultations.errors';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
import { resolveConsultOrgId } from './consultations.service';
import {
  createAppointmentCheckout,
  listAdminAppointments,
  updateAdminAppointment,
  verifyAppointmentPayment,
} from './consultations.admin.service';

export class AstrologyConsultationsAdminController {
  public static async checkout(c: Context) {
    const id = (c.req.param('id') || '').trim();
    const body = await c.req.json<Record<string, any>>().catch(() => null);
    const token = typeof body?.token === 'string' ? body.token.trim() : '';
    if (!id || !token) return failConsult(c, 400, 'INVALID_BODY', 'Appointment id and token are required.');
    if (!UUID_RE.test(id)) return failConsult(c, 400, 'INVALID_ID', 'Invalid appointment id.');

    try {
      const orgId = await resolveConsultOrgId();
      const order = await createAppointmentCheckout(orgId, id, token);
      return c.json({ success: true, data: order }, 201);
    } catch (err) {
      return handleConsultError(c, err, 'CHECKOUT_FAILED');
    }
  }

  public static async verifyPayment(c: Context) {
    const id = (c.req.param('id') || '').trim();
    const body = await c.req.json<Record<string, any>>().catch(() => null);
    const required = ['token', 'razorpayOrderId', 'razorpayPaymentId', 'razorpaySignature'];
    if (!id || !body || required.some((k) => typeof body[k] !== 'string' || !body[k].trim())) {
      return failConsult(
        c,
        400,
        'INVALID_BODY',
        'token, razorpayOrderId, razorpayPaymentId and razorpaySignature are required.'
      );
    }
    if (!UUID_RE.test(id)) return failConsult(c, 400, 'INVALID_ID', 'Invalid appointment id.');

    try {
      const orgId = await resolveConsultOrgId();
      const appointment = await verifyAppointmentPayment(orgId, id, body.token, {
        razorpayOrderId: body.razorpayOrderId,
        razorpayPaymentId: body.razorpayPaymentId,
        razorpaySignature: body.razorpaySignature,
      });
      return c.json({ success: true, data: { appointment } });
    } catch (err) {
      return handleConsultError(c, err, 'VERIFY_FAILED');
    }
  }

  public static async adminList(c: Context) {
    const status = (c.req.query('status') || '').trim().toUpperCase();
    if (status && status !== 'ALL' && !VALID_APPOINTMENT_STATUSES.includes(status as AppointmentStatus)) {
      return failConsult(c, 400, 'INVALID_STATUS', 'Invalid status filter.');
    }
    try {
      const orgId = await resolveConsultOrgId();
      const appointments = await listAdminAppointments(orgId, status || undefined);
      return c.json({ success: true, data: { appointments } });
    } catch (err) {
      return handleConsultError(c, err, 'ADMIN_LIST_FAILED');
    }
  }

  public static async adminUpdate(c: Context) {
    const id = (c.req.param('id') || '').trim();
    const body = await c.req.json<Record<string, any>>().catch(() => null);
    if (!id || !body || typeof body !== 'object') {
      return failConsult(c, 400, 'INVALID_JSON', 'Valid JSON body is required.');
    }
    if (!UUID_RE.test(id)) return failConsult(c, 400, 'INVALID_ID', 'Invalid appointment id.');
    if (body.status && !VALID_APPOINTMENT_STATUSES.includes(body.status)) {
      return failConsult(c, 400, 'INVALID_STATUS', 'status must be PENDING, CONFIRMED, COMPLETED, or CANCELLED.');
    }
    if (body.preferredDate && !isValidIsoDate(body.preferredDate)) {
      return failConsult(c, 400, 'INVALID_DATE', 'preferredDate must use YYYY-MM-DD format.');
    }
    if (
      body.preferredSlot &&
      !CONSULTATION_SLOTS.includes(body.preferredSlot as (typeof CONSULTATION_SLOTS)[number]) &&
      // Marketplace appointments use 24-hour custom slots ("14:30"), not the
      // legacy fixed list — allow both so admins can reschedule them.
      !/^\d{2}:\d{2}$/.test(body.preferredSlot)
    ) {
      return failConsult(c, 400, 'INVALID_SLOT', 'Invalid preferredSlot.');
    }

    try {
      const orgId = await resolveConsultOrgId();
      const appointment = await updateAdminAppointment(orgId, id, {
        status: body.status,
        preferredDate: body.preferredDate,
        preferredSlot: body.preferredSlot,
        meetingLink: typeof body.meetingLink === 'string' ? body.meetingLink.trim().slice(0, 500) : undefined,
        adminNotes: typeof body.adminNotes === 'string' ? body.adminNotes.trim().slice(0, 2000) : undefined,
      });
      return c.json({ success: true, data: { appointment } });
    } catch (err) {
      return handleConsultError(c, err, 'ADMIN_UPDATE_FAILED');
    }
  }
}
