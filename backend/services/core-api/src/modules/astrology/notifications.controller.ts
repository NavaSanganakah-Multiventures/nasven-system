/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Push Notification & In-App Feed Controller
 */

import type { Context } from 'hono';
import { ok, fail } from './controller-utils';
import type { AstrologyAuthContext } from './astrology-auth.middleware';
import { DEFAULT_MASTER_ORG_ID } from '../auth/org-resolution.helper';
import {
  registerPushToken,
  listNotifications,
  markNotificationRead,
  markAllRead,
} from './notifications.service';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class NotificationsController {
  private static auth(c: Context): { orgId: string; userId: string } {
    const auth = c.get('astrologyAuth') as AstrologyAuthContext;
    const orgId = auth.orgId && UUID_RE.test(auth.orgId) ? auth.orgId : DEFAULT_MASTER_ORG_ID;
    return { orgId, userId: auth.userId };
  }

  /** POST /notifications/token — register or refresh an FCM push token. */
  public static async registerToken(c: Context) {
    const { orgId, userId } = this.auth(c);
    const body = await c.req.json<Record<string, any>>().catch(() => null);
    const token = typeof body?.fcmToken === 'string' ? body.fcmToken.trim() : '';
    const platform = typeof body?.platform === 'string' ? body.platform : 'android';
    const appVersion = typeof body?.appVersion === 'string' ? body.appVersion : undefined;
    if (!token || token.length < 50 || token.length > 500) {
      return fail(c, 'INVALID_TOKEN', 'A valid fcmToken is required.', 400);
    }
    try {
      await registerPushToken(orgId, userId, token, platform, appVersion);
      return ok(c, { registered: true });
    } catch {
      return fail(c, 'TOKEN_REGISTER_FAILED', 'Unable to register push token.', 500);
    }
  }

  /** GET /notifications — user's in-app notification feed. */
  public static async list(c: Context) {
    const { orgId, userId } = this.auth(c);
    try {
      const limit = Math.min(100, Math.max(1, Number(c.req.query('limit')) || 50));
      const notifications = await listNotifications(orgId, userId, limit);
      const unread = notifications.filter((n) => !n.read_at).length;
      return ok(c, { notifications, unread });
    } catch {
      return fail(c, 'NOTIFICATIONS_FAILED', 'Unable to load notifications.', 500);
    }
  }

  /** PATCH /notifications/:id/read — mark one read. */
  public static async markRead(c: Context) {
    const { orgId, userId } = this.auth(c);
    const id = (c.req.param('id') || '').trim();
    if (!UUID_RE.test(id)) {
      return fail(c, 'INVALID_ID', 'Invalid notification id.', 400);
    }
    try {
      const updated = await markNotificationRead(orgId, userId, id);
      return ok(c, { updated });
    } catch {
      return fail(c, 'MARK_READ_FAILED', 'Unable to mark notification as read.', 500);
    }
  }

  /** POST /notifications/read-all — mark everything read. */
  public static async markAllRead(c: Context) {
    const { orgId, userId } = this.auth(c);
    try {
      const count = await markAllRead(orgId, userId);
      return ok(c, { marked: count });
    } catch {
      return fail(c, 'MARK_ALL_FAILED', 'Unable to mark notifications as read.', 500);
    }
  }
}
