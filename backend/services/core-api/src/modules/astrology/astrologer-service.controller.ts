/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrologer Portal — service catalog & weekly availability windows.
 */

import type { Context } from 'hono';
import type { AuthenticatedUser } from '../../middlewares/auth.middleware';
import { failAstrologer, handleAstrologerError } from './astrologers.errors';
import { requireAstrologerByUserId } from './astrologers.service';
import {
  deleteOwnService,
  listOwnServices,
  listOwnSlots,
  replaceWeeklySlots,
  upsertOwnService,
} from './astrologer-services.service';
import {
  listOwnTimeOff,
  parseTimeOffInput,
  replaceTimeOff,
} from './astrologer-timeoff.service';
import { parseServiceInput, parseWeeklySlots, isUuid } from './astrologers.validation';
import { resolveConsultOrgId } from './consultations.service';

function userIdOf(c: Context): string | null {
  const user = c.get('user') as AuthenticatedUser | undefined;
  return user?.userId || null;
}

export class AstrologerServiceController {
  public static async list(c: Context) {
    const userId = userIdOf(c);
    if (!userId) return failAstrologer(c, 401, 'UNAUTHORIZED', 'Authentication required.');
    try {
      const orgId = await resolveConsultOrgId();
      const astrologer = await requireAstrologerByUserId(orgId, userId);
      const services = await listOwnServices(orgId, astrologer.id);
      return c.json({ success: true, data: { services } });
    } catch (err) {
      return handleAstrologerError(c, err, 'SERVICES_FETCH_FAILED');
    }
  }

  public static async create(c: Context) {
    const userId = userIdOf(c);
    if (!userId) return failAstrologer(c, 401, 'UNAUTHORIZED', 'Authentication required.');
    const parsed = parseServiceInput(await c.req.json<Record<string, any>>().catch(() => null));
    if (!parsed.ok) return failAstrologer(c, 400, parsed.code, parsed.message);
    try {
      const orgId = await resolveConsultOrgId();
      const astrologer = await requireAstrologerByUserId(orgId, userId);
      const service = await upsertOwnService(orgId, astrologer.id, parsed.value);
      return c.json({ success: true, data: { service } }, 201);
    } catch (err) {
      return handleAstrologerError(c, err, 'SERVICE_CREATE_FAILED');
    }
  }

  public static async update(c: Context) {
    const userId = userIdOf(c);
    if (!userId) return failAstrologer(c, 401, 'UNAUTHORIZED', 'Authentication required.');
    const id = (c.req.param('id') || '').trim();
    const parsed = parseServiceInput(await c.req.json<Record<string, any>>().catch(() => null));
    if (!isUuid(id)) return failAstrologer(c, 400, 'INVALID_ID', 'कृपया मान्य सेवा आईडी भेजें।');
    if (!parsed.ok) return failAstrologer(c, 400, parsed.code, parsed.message);
    try {
      const orgId = await resolveConsultOrgId();
      const astrologer = await requireAstrologerByUserId(orgId, userId);
      const service = await upsertOwnService(orgId, astrologer.id, parsed.value, id);
      return c.json({ success: true, data: { service } });
    } catch (err) {
      return handleAstrologerError(c, err, 'SERVICE_UPDATE_FAILED');
    }
  }

  public static async remove(c: Context) {
    const userId = userIdOf(c);
    if (!userId) return failAstrologer(c, 401, 'UNAUTHORIZED', 'Authentication required.');
    const id = (c.req.param('id') || '').trim();
    if (!isUuid(id)) return failAstrologer(c, 400, 'INVALID_ID', 'कृपया मान्य सेवा आईडी भेजें।');
    try {
      const orgId = await resolveConsultOrgId();
      const astrologer = await requireAstrologerByUserId(orgId, userId);
      await deleteOwnService(orgId, astrologer.id, id);
      return c.json({ success: true, data: { id } });
    } catch (err) {
      return handleAstrologerError(c, err, 'SERVICE_DELETE_FAILED');
    }
  }

  public static async getSlots(c: Context) {
    const userId = userIdOf(c);
    if (!userId) return failAstrologer(c, 401, 'UNAUTHORIZED', 'Authentication required.');
    try {
      const orgId = await resolveConsultOrgId();
      const astrologer = await requireAstrologerByUserId(orgId, userId);
      const slots = await listOwnSlots(orgId, astrologer.id);
      return c.json({ success: true, data: { slots } });
    } catch (err) {
      return handleAstrologerError(c, err, 'SLOTS_FETCH_FAILED');
    }
  }

  public static async putSlots(c: Context) {
    const userId = userIdOf(c);
    if (!userId) return failAstrologer(c, 401, 'UNAUTHORIZED', 'Authentication required.');
    const parsed = parseWeeklySlots(await c.req.json<Record<string, any>>().catch(() => null));
    if (!parsed.ok) return failAstrologer(c, 400, parsed.code, parsed.message);
    try {
      const orgId = await resolveConsultOrgId();
      const astrologer = await requireAstrologerByUserId(orgId, userId);
      const slots = await replaceWeeklySlots(orgId, astrologer.id, parsed.value);
      return c.json({ success: true, data: { slots } });
    } catch (err) {
      return handleAstrologerError(c, err, 'SLOTS_SAVE_FAILED');
    }
  }

  public static async getTimeOff(c: Context) {
    const userId = userIdOf(c);
    if (!userId) return failAstrologer(c, 401, 'UNAUTHORIZED', 'Authentication required.');
    try {
      const orgId = await resolveConsultOrgId();
      const astrologer = await requireAstrologerByUserId(orgId, userId);
      const timeOff = await listOwnTimeOff(orgId, astrologer.id);
      return c.json({ success: true, data: { timeOff } });
    } catch (err) {
      return handleAstrologerError(c, err, 'TIME_OFF_FETCH_FAILED');
    }
  }

  public static async putTimeOff(c: Context) {
    const userId = userIdOf(c);
    if (!userId) return failAstrologer(c, 401, 'UNAUTHORIZED', 'Authentication required.');
    const parsed = parseTimeOffInput(await c.req.json<Record<string, any>>().catch(() => null));
    if (!parsed.ok) return failAstrologer(c, 400, parsed.code, parsed.message);
    try {
      const orgId = await resolveConsultOrgId();
      const astrologer = await requireAstrologerByUserId(orgId, userId);
      const timeOff = await replaceTimeOff(orgId, astrologer.id, parsed.value);
      return c.json({ success: true, data: { timeOff } });
    } catch (err) {
      return handleAstrologerError(c, err, 'TIME_OFF_SAVE_FAILED');
    }
  }
}
