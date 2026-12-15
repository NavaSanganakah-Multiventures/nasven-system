/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Sovereign User Session & Device Management Controller
 * Sub-250 Lines Modular Architecture
 */

import { Context } from 'hono';
import { SessionService } from './session.service';
import { SecurityAuditService } from './security-audit.service';

export class SessionController {
  public static async listSessions(c: Context) {
    const user = c.get('user');
    if (!user || !user.userId) {
      return c.json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Authentication required' } }, 401);
    }

    try {
      const sessions = await SessionService.listActiveSessions(user.userId, user.sessionId);
      return c.json({
        success: true,
        data: {
          total: sessions.length,
          sessions,
        },
      });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'SESSION_FETCH_FAILED', message: err.message } }, 500);
    }
  }

  public static async revokeSession(c: Context) {
    const user = c.get('user');
    const sessionId = c.req.param('id');
    if (!sessionId) {
      return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'Session ID is required' } }, 400);
    }
    if (!user || !user.userId) {
      return c.json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Authentication required' } }, 401);
    }

    try {
      const ok = await SessionService.revokeSession(user.userId, sessionId);
      if (!ok) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Session not found or already revoked' } }, 404);
      }
      SecurityAuditService.recordEvent({
        userId: user.userId,
        email: user.email,
        eventType: 'SESSION_REVOKED',
        severity: 'INFO',
        metadata: { sessionId },
      }).catch(() => {});
      return c.json({ success: true, message: 'Session revoked successfully' });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'REVOKE_FAILED', message: err.message } }, 500);
    }
  }

  public static async revokeOtherSessions(c: Context) {
    const user = c.get('user');
    if (!user || !user.userId) {
      return c.json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Authentication required' } }, 401);
    }

    try {
      const revokedCount = await SessionService.revokeAllOtherSessions(user.userId, user.sessionId);
      SecurityAuditService.recordEvent({
        userId: user.userId,
        email: user.email,
        eventType: 'SESSION_REVOKED_OTHERS',
        severity: 'INFO',
        metadata: { revokedCount },
      }).catch(() => {});
      return c.json({
        success: true,
        message: `${revokedCount} other session(s) revoked successfully. Current session remains active.`,
        data: { revokedCount },
      });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'REVOKE_ALL_FAILED', message: err.message } }, 500);
    }
  }

  /** "Log out everywhere": revokes every session, including the caller's. */
  public static async revokeAllSessions(c: Context) {
    const user = c.get('user');
    if (!user || !user.userId) {
      return c.json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Authentication required' } }, 401);
    }

    try {
      const revokedCount = await SessionService.revokeAllSessions(user.userId);
      SecurityAuditService.recordEvent({
        userId: user.userId,
        email: user.email,
        eventType: 'SESSION_REVOKED_ALL',
        severity: 'INFO',
        metadata: { revokedCount },
      }).catch(() => {});
      return c.json({
        success: true,
        message: `All ${revokedCount} session(s) revoked. Please sign in again.`,
        data: { revokedCount },
      });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'REVOKE_EVERYWHERE_FAILED', message: err.message } }, 500);
    }
  }
}
