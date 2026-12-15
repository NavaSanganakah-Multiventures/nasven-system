/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Sovereign User Session & Device Management Service
 * Multi-Device Audit, IP Geolocation/Client Tracking, and Revocation Engine
 * Sub-250 Lines Modular Architecture
 */

import { db } from '../../core/db/pool';
import { sessionPolicy } from '../../core/security/session-policy';

export interface UserSessionRecord {
  id: string;
  userId: string;
  ipAddress: string;
  userAgent: string;
  deviceSummary: string;
  deviceId: string | null;
  deviceName: string | null;
  platform: string | null;
  isCurrent: boolean;
  createdAt: string;
  lastActiveAt: string;
  expiresAt: string;
}

export class SessionService {
  /**
   * Summarizes user agent string into friendly human-readable browser/OS label.
   */
  public static parseDeviceSummary(ua?: string): string {
    if (!ua) return 'अज्ञात उपकरण (Unknown Device)';
    let browser = 'Web Browser';
    let os = 'Device';

    if (ua.includes('Edg/')) browser = 'Microsoft Edge';
    else if (ua.includes('Chrome/')) browser = 'Google Chrome';
    else if (ua.includes('Safari/') && !ua.includes('Chrome')) browser = 'Apple Safari';
    else if (ua.includes('Firefox/')) browser = 'Mozilla Firefox';
    else if (ua.includes('curl')) browser = 'CLI API (curl)';
    else if (ua.includes('Postman')) browser = 'Postman Client';

    if (ua.includes('Windows NT 10.0')) os = 'Windows 10/11';
    else if (ua.includes('Windows')) os = 'Windows';
    else if (ua.includes('Mac OS X')) os = 'macOS';
    else if (ua.includes('Android')) os = 'Android Mobile';
    else if (ua.includes('iPhone')) os = 'Apple iPhone';
    else if (ua.includes('iPad')) os = 'Apple iPad';
    else if (ua.includes('Linux')) os = 'Linux Server/Desktop';

    return `${browser} • ${os}`;
  }

  /**
   * Retrieves active, non-expired sessions for a user.
   */
  public static async listActiveSessions(userId: string, currentSessionId?: string): Promise<UserSessionRecord[]> {
    let res;
    try {
      res = await db.query(
        `SELECT id, user_id, ip_address, user_agent, device_id, device_name, platform,
                last_active_at, expires_at, created_at
         FROM user_sessions
         WHERE user_id = $1
           AND expires_at > CURRENT_TIMESTAMP
         ORDER BY COALESCE(last_active_at, created_at) DESC LIMIT 50`,
        [userId]
      );
    } catch (err: any) {
      // Pre-0087 database (deploy before migration): list without device fields
      // rather than failing the whole screen.
      if (!/column .* does not exist/i.test(err?.message || '')) throw err;
      res = await db.query(
        `SELECT id, user_id, ip_address, user_agent, last_active_at, expires_at, created_at
         FROM user_sessions
         WHERE user_id = $1
           AND expires_at > CURRENT_TIMESTAMP
         ORDER BY COALESCE(last_active_at, created_at) DESC LIMIT 50`,
        [userId]
      );
    }

    // Inactivity and the absolute ceiling are applied in JS so the policy has
    // one definition (sessionPolicy) and the mock SQL store keeps working.
    const now = Date.now();
    const activeSince = now - sessionPolicy.idleMs;
    const absoluteFloor = now - sessionPolicy.absoluteMs;
    const rows = res.rows.filter((row: any) => {
      const lastActive = new Date(row.last_active_at || row.created_at).getTime();
      const createdAt = new Date(row.created_at).getTime();
      // Non-finite timestamps are treated as dead (fail closed), not listed.
      return (
        Number.isFinite(lastActive) &&
        lastActive >= activeSince &&
        Number.isFinite(createdAt) &&
        createdAt >= absoluteFloor
      );
    });

    return rows.map((row: any, idx: number) => ({
      id: row.id,
      userId: row.user_id,
      ipAddress: row.ip_address || '127.0.0.1',
      userAgent: row.user_agent || 'Unknown Client',
      deviceSummary: row.device_name || this.parseDeviceSummary(row.user_agent),
      deviceId: row.device_id ?? null,
      deviceName: row.device_name ?? null,
      platform: row.platform ?? null,
      isCurrent: currentSessionId ? row.id === currentSessionId : idx === 0,
      createdAt: row.created_at,
      lastActiveAt: row.last_active_at || row.created_at,
      expiresAt: row.expires_at,
    }));
  }

  /**
   * Revokes a specific session by ID for a user.
   */
  public static async revokeSession(userId: string, sessionId: string): Promise<boolean> {
    const res = await db.query(
      `DELETE FROM user_sessions WHERE id = $1 AND user_id = $2 RETURNING id`,
      [sessionId, userId]
    );
    return res.rows.length > 0;
  }

  /**
   * Revokes all other sessions for a user except the given session ID.
   */
  public static async revokeAllOtherSessions(userId: string, keepSessionId?: string): Promise<number> {
    let res;
    if (keepSessionId) {
      res = await db.query(
        `DELETE FROM user_sessions WHERE user_id = $1 AND id != $2 RETURNING id`,
        [userId, keepSessionId]
      );
    } else {
      res = await db.query(
        `DELETE FROM user_sessions
         WHERE user_id = $1 AND id NOT IN (
           SELECT id FROM user_sessions WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1
         ) RETURNING id`,
        [userId]
      );
    }
    return res.rows.length;
  }

  /**
   * Revokes every session for the user, including the caller's. Used by the
   * "log out everywhere" action; the client clears its tokens on success.
   */
  public static async revokeAllSessions(userId: string): Promise<number> {
    const res = await db.query(
      `DELETE FROM user_sessions WHERE user_id = $1 RETURNING id`,
      [userId]
    );
    return res.rows.length;
  }
}

