/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology Consultancy & Appointment Booking Service (Core Booking Flow)
 *
 * All queries include explicit `org_id` filtering (Rule 04 / Rule 10).
 * Rule 12 compliant (< 250 lines), Rule 18 compliant (Web Crypto only).
 */

import { db } from '../../core/db/pool';
import {
  CONSULTATION_SLOTS,
  type AppointmentRow,
  type ConsultationServiceRow,
  type CreateAppointmentInput,
} from './consultations.types';
import { ConsultationServiceError } from './consultations.errors';
import { notifyAppointmentCreated } from './consultations.notify';

const DEFAULT_MASTER_ORG_ID = '00000000-0000-0000-0000-000000000001';
/** IST (UTC+05:30) is the default for Vedic consultations; callers may override it. */
const DEFAULT_TIMEZONE_OFFSET = 5.5;

function generateAppointmentToken(): string {
  const year = new Date().getFullYear();
  const buf = new Uint8Array(6); // 48-bit CSPRNG hex suffix -> 2.81e14 combinations
  crypto.getRandomValues(buf);
  const suffix = Array.from(buf, (b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
  return `CONS-${year}-${suffix}`;
}

export function normalizeLast4(phone: string): string {
  return phone.replace(/\D/g, '').slice(-4);
}

export async function resolveConsultOrgId(): Promise<string> {
  const preferred = await db.query<{ id: string }>(
    'SELECT id FROM organizations WHERE id = $1 AND is_active = TRUE LIMIT 1',
    [DEFAULT_MASTER_ORG_ID]
  );
  if (preferred.rows[0]?.id) return String(preferred.rows[0].id);

  const fallback = await db.query<{ id: string }>(
    'SELECT id FROM organizations WHERE is_active = TRUE ORDER BY created_at ASC LIMIT 1'
  );
  if (fallback.rows[0]?.id) return String(fallback.rows[0].id);

  return DEFAULT_MASTER_ORG_ID;
}

export async function listConsultationServices(orgId: string): Promise<ConsultationServiceRow[]> {
  const res = await db.query<ConsultationServiceRow>(
    `SELECT id, org_id, slug, title, subtitle, duration_minutes, fee_paise, currency,
            product_code, supported_modes, sort_order, is_active
       FROM astrology_consultation_services
      WHERE org_id = $1 AND is_active = TRUE
      ORDER BY sort_order ASC, fee_paise ASC`,
    [orgId]
  );
  return res.rows.map((row) => ({
    ...row,
    fee_paise: Number(row.fee_paise),
    duration_minutes: Number(row.duration_minutes),
    supported_modes: Array.isArray(row.supported_modes) ? row.supported_modes : ['call'],
  }));
}

export async function getSlotAvailability(
  orgId: string,
  date: string
): Promise<Array<{ slot: string; available: boolean }>> {
  const bookedRes = await db.query<{ preferred_slot: string }>(
    `SELECT preferred_slot
       FROM astrology_appointments
      WHERE org_id = $1 AND preferred_date = $2 AND status = 'CONFIRMED'`,
    [orgId, date]
  );
  const taken = new Set(bookedRes.rows.map((r) => r.preferred_slot));
  return CONSULTATION_SLOTS.map((slot) => ({ slot, available: !taken.has(slot) }));
}

export async function createAppointment(
  orgId: string,
  input: CreateAppointmentInput
): Promise<AppointmentRow> {
  const slug = (input.serviceSlug || 'initial-callback').trim();
  const svcRes = await db.query<ConsultationServiceRow>(
    `SELECT id, slug, title, fee_paise, currency, product_code, supported_modes
       FROM astrology_consultation_services
      WHERE org_id = $1 AND slug = $2 AND is_active = TRUE
      LIMIT 1`,
    [orgId, slug]
  );
  const svc = svcRes.rows[0];
  if (!svc) {
    throw new ConsultationServiceError('INVALID_SERVICE', 'Selected consultation service was not found.', 400);
  }

  const modes = Array.isArray(svc.supported_modes) ? svc.supported_modes : ['call'];
  if (!modes.includes(input.consultationMode)) {
    throw new ConsultationServiceError(
      'UNSUPPORTED_MODE',
      `Mode ${input.consultationMode} is not available for ${svc.title}.`,
      400
    );
  }

  const conflict = await db.query<{ id: string }>(
    `SELECT id FROM astrology_appointments
      WHERE org_id = $1 AND preferred_date = $2 AND preferred_slot = $3 AND status = 'CONFIRMED'
      LIMIT 1`,
    [orgId, input.preferredDate, input.preferredSlot]
  );
  if (conflict.rows[0]) {
    throw new ConsultationServiceError(
      'SLOT_UNAVAILABLE',
      'यह समय-स्लॉट पहले से बुक (Confirmed) हो चुका है। कृपया कोई अन्य समय चुनें।',
      409
    );
  }

  const token = generateAppointmentToken();
  const feePaise = Number(svc.fee_paise || 0);
  const paymentStatus = feePaise === 0 ? 'FREE' : 'PENDING';

  // Phase D4: client contact fields live directly on astrology_appointments;
  // the retired crm_contacts table and crm_contact_id column are gone.
  const inserted = await db.query<AppointmentRow>(
    `INSERT INTO astrology_appointments (
       org_id, service_id, user_id, token, client_name, phone, email,
       birth_date, birth_time, birth_place, latitude, longitude, timezone_offset,
       topic, consultation_mode, source_channel, preferred_date, preferred_slot, notes,
       fee_paise, currency, payment_status, status
     ) VALUES (
       $1, $2, $3, $4, $5, $6, $7,
       $8, $9, $10, $11, $12, $13,
       $14, $15, $16, $17, $18,
       $19, $20, $21, $22, 'PENDING'
     )
     RETURNING *`,
    [
      orgId, svc.id, input.userId || null, token,
      input.clientName.trim(), input.phone.trim(), input.email ? input.email.trim().toLowerCase() : null,
      input.birthDate || null, input.birthTime || null, input.birthPlace || null,
      input.latitude ?? null, input.longitude ?? null, input.timezoneOffset ?? DEFAULT_TIMEZONE_OFFSET,
      input.topic.trim(), input.consultationMode, input.sourceChannel || 'astrology',
      input.preferredDate, input.preferredSlot,
      input.notes?.trim() || null, feePaise, svc.currency || 'INR', paymentStatus,
    ]
  );

  const row = {
    ...inserted.rows[0],
    fee_paise: Number(inserted.rows[0].fee_paise),
    service_slug: svc.slug,
    service_title: svc.title,
    product_code: svc.product_code,
  };
  void notifyAppointmentCreated(row, svc.title);
  return row;
}

export async function trackAppointment(
  orgId: string,
  token: string,
  phoneLast4?: string,
  userId?: string | null
): Promise<AppointmentRow> {
  const res = await db.query<AppointmentRow>(
    `SELECT a.*, s.slug AS service_slug, s.title AS service_title, s.duration_minutes, s.product_code
       FROM astrology_appointments a
       LEFT JOIN astrology_consultation_services s ON s.id = a.service_id
      WHERE a.org_id = $1 AND UPPER(a.token) = $2
      LIMIT 1`,
    [orgId, token.trim().toUpperCase()]
  );
  const appt = res.rows[0];
  const ownsRow = Boolean(appt && userId && appt.user_id === userId);
  const phoneMatches = Boolean(
    appt && phoneLast4 && normalizeLast4(appt.phone) === normalizeLast4(phoneLast4)
  );
  if (!appt || (!ownsRow && !phoneMatches)) {
    throw new ConsultationServiceError(
      'VERIFICATION_REQUIRED',
      'अपॉइंटमेंट विवरण देखने के लिए मान्य टोकन व पंजीकृत फ़ोन नंबर के अंतिम 4 अंक दर्ज करें।',
      403
    );
  }
  return { ...appt, fee_paise: Number(appt.fee_paise) };
}

export async function listUserAppointments(orgId: string, userId: string): Promise<AppointmentRow[]> {
  const res = await db.query<AppointmentRow>(
    `SELECT a.*, s.slug AS service_slug, s.title AS service_title, s.duration_minutes, s.product_code
       FROM astrology_appointments a
       LEFT JOIN astrology_consultation_services s ON s.id = a.service_id
      WHERE a.org_id = $1 AND a.user_id = $2
      ORDER BY a.created_at DESC
      LIMIT 50`,
    [orgId, userId]
  );
  return res.rows.map((r) => ({ ...r, fee_paise: Number(r.fee_paise) }));
}
