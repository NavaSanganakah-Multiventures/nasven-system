/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrologer Portal — own profile & appointment management (Bearer JWT).
 */

import type { Context } from 'hono';
import type { AuthenticatedUser } from '../../middlewares/auth.middleware';
import { failAstrologer, handleAstrologerError } from './astrologers.errors';
import {
  getAstrologerByUserId,
  requireAstrologerByUserId,
  upsertAstrologerProfile,
} from './astrologers.service';
import { parseProfileInput, isUuid } from './astrologers.validation';
import {
  listAstrologerAppointments,
  updateAstrologerAppointment,
} from './astrologers.booking.service';
import { resolveConsultOrgId } from './consultations.service';

const ALLOWED_STATUS = new Set(['ALL', 'PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED']);
const PORTAL_STATUSES = new Set(['CONFIRMED', 'COMPLETED', 'CANCELLED']);

function userIdOf(c: Context): string | null {
  const user = c.get('user') as AuthenticatedUser | undefined;
  return user?.userId || null;
}

export class AstrologerPortalController {
  public static async getProfile(c: Context) {
    const userId = userIdOf(c);
    if (!userId) return failAstrologer(c, 401, 'UNAUTHORIZED', 'Authentication required.');
    try {
      const orgId = await resolveConsultOrgId();
      const astrologer = await getAstrologerByUserId(orgId, userId);
      return c.json({ success: true, data: { astrologer } });
    } catch (err) {
      return handleAstrologerError(c, err, 'PROFILE_FETCH_FAILED');
    }
  }

  public static async upsertProfile(c: Context) {
    const userId = userIdOf(c);
    if (!userId) return failAstrologer(c, 401, 'UNAUTHORIZED', 'Authentication required.');
    const body = await c.req.json<Record<string, any>>().catch(() => null);
    const parsed = parseProfileInput(body);
    if (!parsed.ok) return failAstrologer(c, 400, parsed.code, parsed.message);
    try {
      const orgId = await resolveConsultOrgId();
      const astrologer = await upsertAstrologerProfile(orgId, userId, parsed.value);
      return c.json({ success: true, data: { astrologer } });
    } catch (err) {
      return handleAstrologerError(c, err, 'PROFILE_SAVE_FAILED');
    }
  }

  public static async listAppointments(c: Context) {
    const userId = userIdOf(c);
    if (!userId) return failAstrologer(c, 401, 'UNAUTHORIZED', 'Authentication required.');
    const status = (c.req.query('status') || 'ALL').toUpperCase();
    if (!ALLOWED_STATUS.has(status)) {
      return failAstrologer(c, 400, 'INVALID_STATUS', 'Invalid status filter.');
    }
    try {
      const orgId = await resolveConsultOrgId();
      const astrologer = await requireAstrologerByUserId(orgId, userId);
      const appointments = await listAstrologerAppointments(orgId, astrologer.id, status);
      return c.json({ success: true, data: { appointments } });
    } catch (err) {
      return handleAstrologerError(c, err, 'APPOINTMENTS_FETCH_FAILED');
    }
  }

  public static async updateAppointment(c: Context) {
    const userId = userIdOf(c);
    if (!userId) return failAstrologer(c, 401, 'UNAUTHORIZED', 'Authentication required.');
    const id = (c.req.param('id') || '').trim();
    const body = await c.req.json<Record<string, any>>().catch(() => null);
    const status = typeof body?.status === 'string' ? body.status.trim().toUpperCase() : '';
    if (!isUuid(id) || !PORTAL_STATUSES.has(status)) {
      return failAstrologer(c, 400, 'INVALID_STATUS', 'status must be CONFIRMED, COMPLETED or CANCELLED.');
    }
    try {
      const orgId = await resolveConsultOrgId();
      const astrologer = await requireAstrologerByUserId(orgId, userId);
      const appointment = await updateAstrologerAppointment(
        orgId,
        astrologer.id,
        id,
        status as 'CONFIRMED' | 'COMPLETED' | 'CANCELLED'
      );
      return c.json({ success: true, data: { appointment } });
    } catch (err) {
      return handleAstrologerError(c, err, 'APPOINTMENT_UPDATE_FAILED');
    }
  }
}
