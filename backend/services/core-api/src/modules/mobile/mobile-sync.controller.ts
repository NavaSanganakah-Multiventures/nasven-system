/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Rule 17 Sovereign Offline Mobile Sync Controller
 * Rule 12 compliant (< 250 lines).
 */

import type { Context } from 'hono';
import type { AuthenticatedUser } from '../../middlewares/auth.middleware';
import { logger, sanitizeLogError } from '../../core/observability/logger';
import { normalizeAppName } from './mobile-sync.logic';
import {
  getMobileSyncSummary,
  pullMobileChanges,
  pushMobileChanges,
  resolveAuthorizedOrgId,
} from './mobile-sync.service';
import {
  MAX_PULL_LIMIT,
  MAX_PUSH_BATCH,
  MobileSyncError,
} from './mobile-sync.types';

function fail(c: Context, code: string, message: string, status: 400 | 401 | 403 | 404 | 409 | 500) {
  return c.json({ success: false, error: { code, message } }, status);
}

function handleError(c: Context, err: unknown) {
  if (err instanceof MobileSyncError) {
    return fail(c, err.code, err.message, err.status);
  }
  // Raw exception text (pg errors, stack hints) never reaches the client.
  logger.error('mobile_sync.unhandled_error', { error: sanitizeLogError(err) });
  return fail(c, 'MOBILE_SYNC_ERROR', 'Sync failed. Please try again.', 500);
}

export class MobileSyncController {
  public static async status(c: Context) {
    try {
      const user = c.get('user') as AuthenticatedUser;
      const appName = normalizeAppName(c.req.query('app'));
      if (!appName) {
        return fail(c, 'INVALID_APP', 'Unsupported mobile app identifier.', 400);
      }
      const orgId = await resolveAuthorizedOrgId(user, c.req.query('orgId'));
      const data = await getMobileSyncSummary(orgId, appName);
      return c.json({ success: true, data });
    } catch (err) {
      return handleError(c, err);
    }
  }

  public static async push(c: Context) {
    try {
      const user = c.get('user') as AuthenticatedUser;
      const body = await c.req.json<Record<string, any>>().catch(() => null);
      if (!body || typeof body !== 'object' || !Array.isArray(body.changes)) {
        return fail(c, 'INVALID_BODY', 'changes array is required.', 400);
      }
      if (body.changes.length > MAX_PUSH_BATCH) {
        return fail(c, 'BATCH_TOO_LARGE', `Maximum ${MAX_PUSH_BATCH} changes per push request.`, 400);
      }
      const appName = normalizeAppName(typeof body.app === 'string' ? body.app : c.req.query('app'));
      if (!appName) {
        return fail(c, 'INVALID_APP', 'Unsupported mobile app identifier.', 400);
      }
      const requestedOrg = typeof body.orgId === 'string' ? body.orgId : c.req.query('orgId');
      const orgId = await resolveAuthorizedOrgId(user, requestedOrg);
      const rawDevice = c.req.header('X-Device-ID') || (typeof body.deviceId === 'string' ? body.deviceId : '');
      const deviceId = rawDevice.trim() ? rawDevice.trim().slice(0, 128) : null;

      const result = await pushMobileChanges({
        orgId,
        userId: user.userId,
        appName,
        deviceId,
        rawChanges: body.changes,
      });
      return c.json({ success: true, data: result });
    } catch (err) {
      return handleError(c, err);
    }
  }

  public static async pull(c: Context) {
    try {
      const user = c.get('user') as AuthenticatedUser;
      const appName = normalizeAppName(c.req.query('app'));
      if (!appName) {
        return fail(c, 'INVALID_APP', 'Unsupported mobile app identifier.', 400);
      }
      const orgId = await resolveAuthorizedOrgId(user, c.req.query('orgId'));
      const rawLimit = Number(c.req.query('limit') || MAX_PULL_LIMIT);
      const limit = Number.isFinite(rawLimit)
        ? Math.min(Math.max(1, Math.trunc(rawLimit)), MAX_PULL_LIMIT)
        : MAX_PULL_LIMIT;

      const result = await pullMobileChanges({
        orgId,
        appName,
        since: c.req.query('since'),
        limit,
      });
      return c.json({ success: true, data: result });
    } catch (err) {
      return handleError(c, err);
    }
  }
}
