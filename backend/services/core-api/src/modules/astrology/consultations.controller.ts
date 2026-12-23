/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology Consultancy — Public Booking, Availability & Tracking Controller
 * Rule 12 compliant (< 250 lines).
 */

import type { Context } from 'hono';
import { CryptoEngine } from '../../core/security/crypto';
import { checkUserSession } from '../../middlewares/session-guard';
import { LoginRateLimiter } from '../../core/security/login-rate-limiter';
import {
  APPOINTMENT_SOURCE_CHANNELS,
  CONSULTATION_SLOTS,
  VALID_CONSULTATION_MODES,
  type AppointmentSourceChannel,
  type ConsultationMode,
} from './consultations.types';
import { failConsult, handleConsultError } from './consultations.errors';
import {
  createAppointment,
  getSlotAvailability,
  listConsultationServices,
  listUserAppointments,
  resolveConsultOrgId,
  trackAppointment,
} from './consultations.service';
import { resolveIpAddress } from './usage.service';

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export function isValidIsoDate(raw: string): boolean {
  if (!DATE_RE.test(raw)) return false;
  const [y, m, d] = raw.split('-').map(Number);
  const dt = new Date(0);
  dt.setUTCFullYear(y, m - 1, d);
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}
export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLOT_RE = /^\d{2}:\d{2}$/;
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/;

/**
 * Optional identity for guest-capable endpoints. A presented token must pass
 * the same session guard as every other Bearer route (session-guard rule): a
 * signature-only check would link bookings to accounts whose session was
 * revoked or logged out. Any failure degrades to guest, never an error.
 */
async function optionalUserId(c: Context): Promise<string | null> {
  const authHeader = c.req.header('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  try {
    const payload = CryptoEngine.verifyAccessToken(authHeader.split(' ')[1]);
    const session = await checkUserSession(payload);
    return session.ok ? payload.userId : null;
  } catch {
    return null;
  }
}

export class AstrologyConsultationsController {
  public static async services(c: Context) {
    try {
      const orgId = await resolveConsultOrgId();
      const services = await listConsultationServices(orgId);
      return c.json({ success: true, data: { services, slots: CONSULTATION_SLOTS } });
    } catch (err) {
      return handleConsultError(c, err, 'SERVICES_FETCH_FAILED');
    }
  }

  public static async availability(c: Context) {
    const date = (c.req.query('date') || '').trim();
    if (!isValidIsoDate(date)) {
      return failConsult(c, 400, 'INVALID_DATE', 'date query parameter must use YYYY-MM-DD format.');
    }
    try {
      const orgId = await resolveConsultOrgId();
      const slots = await getSlotAvailability(orgId, date);
      return c.json({ success: true, data: { date, slots } });
    } catch (err) {
      return handleConsultError(c, err, 'AVAILABILITY_FAILED');
    }
  }

  public static async create(c: Context) {
    const body = await c.req.json<Record<string, any>>().catch(() => null);
    if (!body || typeof body !== 'object') {
      return failConsult(c, 400, 'INVALID_JSON', 'Request body must be valid JSON.');
    }

    const clientName = typeof body.clientName === 'string' ? body.clientName.trim() : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
    const phoneDigits = phone.replace(/\D/g, '');
    const email = typeof body.email === 'string' ? body.email.trim() : '';
    const preferredDate = typeof body.preferredDate === 'string' ? body.preferredDate.trim() : '';
    const preferredSlot = typeof body.preferredSlot === 'string' ? body.preferredSlot.trim() : '';
    const topic =
      typeof body.topic === 'string' && body.topic.trim()
        ? body.topic.trim().slice(0, 120)
        : 'जन्मपत्रिका विश्लेषण';
    const mode = (
      typeof body.consultationMode === 'string' ? body.consultationMode.trim() : 'call'
    ) as ConsultationMode;
    // Marketplace booking target (optional). Both ids must be supplied together.
    const astrologerId = typeof body.astrologerId === 'string' ? body.astrologerId.trim() : '';
    const astrologerServiceId =
      typeof body.astrologerServiceId === 'string' ? body.astrologerServiceId.trim() : '';
    const isMarketplace = Boolean(astrologerId || astrologerServiceId);

    if (isMarketplace && (!astrologerId || !astrologerServiceId)) {
      return failConsult(
        c,
        400,
        'INVALID_BOOKING_TARGET',
        'astrologerId and astrologerServiceId must be sent together.'
      );
    }
    if (isMarketplace && (!UUID_RE.test(astrologerId) || !UUID_RE.test(astrologerServiceId))) {
      return failConsult(c, 400, 'INVALID_BOOKING_TARGET', 'Invalid astrologer or service id.');
    }

    if (clientName.length < 2 || clientName.length > 150) {
      return failConsult(c, 400, 'INVALID_NAME', 'कृपया अपना पूरा नाम दर्ज करें (2-150 अक्षर)।');
    }
    if (phoneDigits.length < 7 || phoneDigits.length > 15) {
      return failConsult(c, 400, 'INVALID_PHONE', 'कृपया मान्य फ़ोन / WhatsApp नंबर दर्ज करें।');
    }
    if (email && !EMAIL_RE.test(email)) {
      return failConsult(c, 400, 'INVALID_EMAIL', 'कृपया मान्य ईमेल पता दर्ज करें।');
    }
    if (!isValidIsoDate(preferredDate)) {
      return failConsult(c, 400, 'INVALID_DATE', 'कृपया मान्य तिथि चुनें (YYYY-MM-DD)।');
    }
    const slotIsValid = isMarketplace
      ? SLOT_RE.test(preferredSlot)
      : CONSULTATION_SLOTS.includes(preferredSlot as (typeof CONSULTATION_SLOTS)[number]);
    if (!slotIsValid) {
      return failConsult(c, 400, 'INVALID_SLOT', 'कृपया मान्य समय-स्लॉट चुनें।');
    }
    if (!VALID_CONSULTATION_MODES.includes(mode)) {
      return failConsult(c, 400, 'INVALID_MODE', 'consultationMode must be video, call, or in_person.');
    }

    // Origin site, recorded on the shared appointment row. The astrology site
    // omits it (default 'astrology'); acharypdt.com sends 'acharypdt'. Anything
    // else is refused so unknown sites cannot write into the calendar.
    const rawSource = body.sourceChannel ?? body.source_channel;
    let sourceChannel: AppointmentSourceChannel | undefined;
    if (rawSource !== undefined && rawSource !== null && rawSource !== '') {
      if (
        typeof rawSource !== 'string' ||
        !(APPOINTMENT_SOURCE_CHANNELS as readonly string[]).includes(rawSource)
      ) {
        return failConsult(
          c,
          400,
          'INVALID_SOURCE_CHANNEL',
          'sourceChannel must be astrology or acharypdt.'
        );
      }
      sourceChannel = rawSource as AppointmentSourceChannel;
    }

    try {
      const orgId = await resolveConsultOrgId();
      const appointment = await createAppointment(orgId, {
        userId: await optionalUserId(c),
        serviceSlug: typeof body.serviceSlug === 'string' ? body.serviceSlug : 'initial-callback',
        astrologerId: isMarketplace ? astrologerId : undefined,
        astrologerServiceId: isMarketplace ? astrologerServiceId : undefined,
        clientName,
        phone,
        email: email || undefined,
        birthDate: typeof body.birthDate === 'string' ? body.birthDate.trim().slice(0, 20) : undefined,
        birthTime: typeof body.birthTime === 'string' ? body.birthTime.trim().slice(0, 20) : undefined,
        birthPlace: typeof body.birthPlace === 'string' ? body.birthPlace.trim().slice(0, 160) : undefined,
        latitude: typeof body.latitude === 'number' && Number.isFinite(body.latitude) ? body.latitude : undefined,
        longitude: typeof body.longitude === 'number' && Number.isFinite(body.longitude) ? body.longitude : undefined,
        timezoneOffset:
          typeof body.timezoneOffset === 'number' && Number.isFinite(body.timezoneOffset)
            ? body.timezoneOffset
            : 5.5,
        topic,
        consultationMode: mode,
        sourceChannel,
        preferredDate,
        preferredSlot,
        notes: typeof body.notes === 'string' ? body.notes.slice(0, 2000) : undefined,
      });
      return c.json(
        { success: true, message: 'परामर्श अपॉइंटमेंट सफलतापूर्वक दर्ज हुआ।', data: { appointment } },
        201
      );
    } catch (err) {
      return handleConsultError(c, err, 'BOOKING_FAILED');
    }
  }

  public static async track(c: Context) {
    const token = (c.req.param('token') || '').trim();
    const phoneLast4 = (c.req.query('phoneLast4') || '').trim();
    if (!token) return failConsult(c, 400, 'TOKEN_REQUIRED', 'Appointment token is required.');

    const clientIp = resolveIpAddress(c);
    const tokenKey = `astro-track:${clientIp}:${token.toUpperCase()}`;
    const ipKey = `astro-track-ip:${clientIp}`;
    const [tokenLock, ipLock] = await Promise.all([
      LoginRateLimiter.checkLockout(tokenKey),
      LoginRateLimiter.checkLockout(ipKey),
    ]);
    if (tokenLock.locked || ipLock.locked) {
      return failConsult(c, 429, 'RATE_LIMITED', 'अत्यधिक प्रयास किए गए। कृपया कुछ मिनट बाद पुनः प्रयास करें।');
    }

    try {
      const orgId = await resolveConsultOrgId();
      const appointment = await trackAppointment(orgId, token, phoneLast4 || undefined, await optionalUserId(c));
      await LoginRateLimiter.recordSuccess(tokenKey);
      return c.json({ success: true, data: { appointment } });
    } catch (err) {
      await LoginRateLimiter.recordFailure(tokenKey);
      await LoginRateLimiter.recordFailure(ipKey);
      return handleConsultError(c, err, 'TRACK_FAILED');
    }
  }

  public static async mine(c: Context) {
    const auth = c.get('astrologyAuth') as { userId?: string } | undefined;
    if (!auth?.userId) return failConsult(c, 401, 'UNAUTHORIZED', 'Authentication required.');
    try {
      const orgId = await resolveConsultOrgId();
      const appointments = await listUserAppointments(orgId, auth.userId);
      return c.json({ success: true, data: { appointments } });
    } catch (err) {
      return handleConsultError(c, err, 'MINE_FAILED');
    }
  }
}
