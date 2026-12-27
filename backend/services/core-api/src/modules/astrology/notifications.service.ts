/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Push Notification Service — FCM HTTP v1 API (zero-dependency, Rule 18).
 *
 * Sends push notifications via Google's FCM v1 endpoint using the service
 * account's OAuth token (RS256-signed JWT, Web Crypto only). Falls back to
 * in-app-only (DB row) when FCM is not configured, so the system always
 * works: the Flutter app shows in-app notifications even without FCM keys.
 */

import { db } from '../../core/db/pool';
import { env } from '../../core/config/env';
import jwt from 'jsonwebtoken';

export type NotificationType =
  | 'BOOKING_CONFIRMED'
  | 'BOOKING_CANCELLED'
  | 'BOOKING_REMINDER'
  | 'PAYMENT_SUCCESS'
  | 'PLAN_ACTIVATED'
  | 'REVIEW_RECEIVED'
  | 'ASTROLOGER_VERIFIED'
  | 'GENERAL';

export interface PushPayload {
  type: NotificationType;
  title: string;
  body: string;
  data?: Record<string, string>;
}

// ---------------------------------------------------------------------------
// FCM access token (cached; refresh 50min)
// ---------------------------------------------------------------------------

let cachedFcmToken: { token: string; expiresAt: number } | null = null;

async function getFcmAccessToken(): Promise<string | null> {
  const sa = env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!sa) return null;

  const now = Math.floor(Date.now() / 1000);
  if (cachedFcmToken && cachedFcmToken.expiresAt > now + 60) {
    return cachedFcmToken.token;
  }

  const claims = {
    iss: sa.client_email,
    scope: 'https://www.googleapis.com/auth/firebase.messaging',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  };
  // jwt.sign emits header.payload.signature — a complete OAuth JWT-bearer
  // assertion (RS256 with the service account's private key).
  const assertion = jwt.sign(claims, sa.private_key, { algorithm: 'RS256', noTimestamp: true });

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    signal: AbortSignal.timeout(15_000),
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });
  if (!res.ok) {
    console.error('[notifications] FCM OAuth failed:', res.status);
    return null;
  }
  const body = (await res.json()) as { access_token: string; expires_in: number };
  cachedFcmToken = {
    token: body.access_token,
    expiresAt: now + (body.expires_in || 3600),
  };
  return body.access_token;
}

// ---------------------------------------------------------------------------
// FCM send
// ---------------------------------------------------------------------------

export function isPermanentFcmError(status: number, bodyText: string): boolean {
  try {
    const parsed = JSON.parse(bodyText) as {
      error?: { status?: string; message?: string; details?: Array<{ errorCode?: string }> };
    };
    const errStatus = parsed?.error?.status;
    const msg = (parsed?.error?.message || '').toLowerCase();
    if (errStatus === 'UNREGISTERED') return true;
    if ((parsed?.error?.details || []).some((d) => d?.errorCode === 'UNREGISTERED')) return true;
    if (errStatus === 'NOT_FOUND' && msg.includes('requested entity was not found')) return true;
    if (status === 400 && errStatus === 'INVALID_ARGUMENT' && msg.includes('registration token')) {
      return true;
    }
  } catch {
    // Empty or non-JSON error bodies (proxy/5xx HTML) are transient.
  }
  return false;
}

async function sendFcm(
  projectId: string,
  fcmToken: string,
  payload: PushPayload
): Promise<'ok' | 'deactivate' | 'retry'> {
  try {
    const accessToken = await getFcmAccessToken();
    if (!accessToken) return 'retry';
    const res = await fetch(
      `https://fcm.googleapis.com/v1/projects/${projectId}/messages:send`,
      {
        method: 'POST',
        signal: AbortSignal.timeout(15_000),
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: {
            token: fcmToken,
            notification: { title: payload.title, body: payload.body },
            data: { type: payload.type, ...(payload.data || {}) },
          },
        }),
      }
    );
    if (res.ok) return 'ok';
    const errText = await res.text().catch(() => '');
    return isPermanentFcmError(res.status, errText) ? 'deactivate' : 'retry';
  } catch {
    return 'retry';
  }
}

// ---------------------------------------------------------------------------
// Public API: register token, notify user, list, mark read
// ---------------------------------------------------------------------------

export async function registerPushToken(
  orgId: string,
  userId: string,
  fcmToken: string,
  platform: string,
  appVersion?: string
): Promise<void> {
  await db.query(
    `INSERT INTO astrology_push_tokens (org_id, user_id, fcm_token, platform, app_version)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (org_id, fcm_token)
     DO UPDATE SET user_id = EXCLUDED.user_id, is_active = TRUE,
                   platform = EXCLUDED.platform, updated_at = CURRENT_TIMESTAMP`,
    [orgId, userId, fcmToken, platform, appVersion || null]
  );
}

export async function notifyUser(
  orgId: string,
  userId: string,
  payload: PushPayload
): Promise<void> {
  // 1. Store in-app notification (always, regardless of FCM).
  await db.query(
    `INSERT INTO astrology_notifications (org_id, user_id, type, title, body, data)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb)`,
    [orgId, userId, payload.type, payload.title, payload.body, JSON.stringify(payload.data || {})]
  );

  // 2. Push to all active FCM tokens (best-effort).
  const sa = env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!sa) return;
  const tokens = await db.query<{ fcm_token: string }>(
    `SELECT fcm_token FROM astrology_push_tokens
      WHERE org_id = $1 AND user_id = $2 AND is_active = TRUE
      LIMIT 5`,
    [orgId, userId]
  );
  for (const row of tokens.rows) {
    void sendFcm(sa.project_id, row.fcm_token, payload).then(async (outcome) => {
      if (outcome !== 'deactivate') return;
      // Deactivate only permanently invalid/unregistered tokens.
      await db.query(
        `UPDATE astrology_push_tokens SET is_active = FALSE, updated_at = CURRENT_TIMESTAMP
          WHERE org_id = $1 AND fcm_token = $2`,
        [orgId, row.fcm_token]
      ).catch(() => {});
    });
  }
}

/**
 * Booking-confirmed notification for the client (used by the admin service
 * on both the payment-capture and manual-confirm paths).
 */
export function notifyBookingConfirmed(row: {
  org_id: string;
  user_id: string | null;
  token: string;
}): void {
  if (!row.user_id) return;
  void notifyUser(row.org_id, row.user_id, {
    type: 'BOOKING_CONFIRMED',
    title: 'परामर्श confirmed 🎉',
    body: `आपकी बुकिंग (${row.token}) confirm हो गई है।`,
    data: { token: row.token },
  });
}

export async function listNotifications(orgId: string, userId: string, limit = 50) {
  const res = await db.query(
    `SELECT id, type, title, body, data, read_at, created_at
       FROM astrology_notifications
      WHERE org_id = $1 AND user_id = $2
      ORDER BY created_at DESC
      LIMIT $3`,
    [orgId, userId, limit]
  );
  return res.rows;
}

export async function markNotificationRead(
  orgId: string,
  userId: string,
  notificationId: string
): Promise<boolean> {
  const res = await db.query(
    `UPDATE astrology_notifications
        SET read_at = CURRENT_TIMESTAMP
      WHERE org_id = $1 AND user_id = $2 AND id = $3 AND read_at IS NULL
      RETURNING id`,
    [orgId, userId, notificationId]
  );
  return res.rows.length > 0;
}

export async function markAllRead(orgId: string, userId: string): Promise<number> {
  const res = await db.query(
    `UPDATE astrology_notifications
        SET read_at = CURRENT_TIMESTAMP
      WHERE org_id = $1 AND user_id = $2 AND read_at IS NULL`,
    [orgId, userId]
  );
  return res.rowCount ?? 0;
}
