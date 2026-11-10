/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * LMS Live Whiteboard Controller
 * Ultra-Low-RAM Collaborative Vector Whiteboard & Student Draw Permissions
 */

import { Context } from 'hono';
import { db } from '../../core/db/pool';
import { publicErrorMessage } from '../../core/http/error-response';

export class LmsWhiteboardController {
  public static async getWhiteboard(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const sessionId = c.req.param('session_id') || '';

    try {
      const res = await db.query(
        `SELECT session_id, title, status, whiteboard_state, whiteboard_updated_at, whiteboard_snapshot_url
         FROM lms_live_sessions WHERE session_id = $1 AND org_id = $2`,
        [sessionId, orgId]
      );

      if (res.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Session not found' } }, 404);
      }

      const session = res.rows[0];
      const state = session.whiteboard_state || { elements: [], isLocked: true, version: 1 };

      return c.json({
        success: true,
        data: {
          sessionId: session.session_id,
          title: session.title,
          status: session.status,
          whiteboardState: state,
          isLocked: state.isLocked ?? true,
          updatedAt: session.whiteboard_updated_at,
          snapshotUrl: session.whiteboard_snapshot_url,
        },
      });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'GET_WHITEBOARD_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async saveWhiteboard(c: Context) {
    const user = c.get('user');
    const orgId = c.get('orgId') || user?.orgId;
    const sessionId = c.req.param('session_id') || '';
    const body = await c.req.json();

    if (!body.elements || !Array.isArray(body.elements)) {
      return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'elements array required' } }, 400);
    }

    try {
      const sessRes = await db.query(
        'SELECT session_id, instructor_name, whiteboard_state FROM lms_live_sessions WHERE session_id = $1 AND org_id = $2',
        [sessionId, orgId]
      );
      if (sessRes.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Session not found' } }, 404);
      }

      const isInstructor = user.role === 'OWNER' || user.role === 'ADMIN' || user.role === 'MANAGER' ||
        user.fullName === sessRes.rows[0].instructor_name;

      if (!isInstructor) {
        const attRes = await db.query(
          'SELECT can_draw FROM lms_live_attendees WHERE session_id = $1 AND student_id = $2',
          [sessionId, user.userId]
        );
        if (!attRes.rows[0]?.can_draw) {
          return c.json({ success: false, error: { code: 'FORBIDDEN', message: 'Whiteboard is currently locked for students' } }, 403);
        }
      }

      const currentState = sessRes.rows[0].whiteboard_state || {};
      const updatedState = {
        elements: body.elements,
        isLocked: body.isLocked !== undefined ? Boolean(body.isLocked) : (currentState.isLocked ?? true),
        version: (currentState.version || 1) + 1,
        lastModifiedBy: user.userId,
      };

      await db.query(
        `UPDATE lms_live_sessions
         SET whiteboard_state = $1, whiteboard_updated_at = CURRENT_TIMESTAMP
         WHERE session_id = $2 AND org_id = $3`,
        [JSON.stringify(updatedState), sessionId, orgId]
      );

      return c.json({
        success: true,
        data: {
          sessionId,
          elementCount: body.elements.length,
          version: updatedState.version,
          updatedAt: new Date().toISOString(),
        },
      });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'SAVE_WHITEBOARD_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async lockWhiteboard(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const sessionId = c.req.param('session_id') || '';
    const body = await c.req.json();
    const isLocked = body.isLocked !== false;

    try {
      const sessRes = await db.query(
        'SELECT whiteboard_state FROM lms_live_sessions WHERE session_id = $1 AND org_id = $2',
        [sessionId, orgId]
      );
      if (sessRes.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Session not found' } }, 404);
      }

      const state = sessRes.rows[0].whiteboard_state || { elements: [], version: 1 };
      state.isLocked = isLocked;

      await db.query(
        `UPDATE lms_live_sessions
         SET whiteboard_state = $1, whiteboard_updated_at = CURRENT_TIMESTAMP
         WHERE session_id = $2 AND org_id = $3`,
        [JSON.stringify(state), sessionId, orgId]
      );

      return c.json({ success: true, data: { sessionId, isLocked } });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'LOCK_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async grantDrawPermission(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const sessionId = c.req.param('session_id') || '';
    const body = await c.req.json();

    if (!body.studentId) {
      return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'studentId is required' } }, 400);
    }

    const canDraw = Boolean(body.canDraw);

    try {
      const res = await db.query(
        `UPDATE lms_live_attendees
         SET can_draw = $1
         WHERE session_id = $2 AND student_id = $3 AND org_id = $4
         RETURNING *`,
        [canDraw, sessionId, body.studentId, orgId]
      );

      if (res.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Attendee not found' } }, 404);
      }

      return c.json({ success: true, data: { sessionId, studentId: body.studentId, canDraw } });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'GRANT_DRAW_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async clearWhiteboard(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const sessionId = c.req.param('session_id') || '';

    try {
      const state = { elements: [], isLocked: true, version: 1, clearedAt: new Date().toISOString() };
      const res = await db.query(
        `UPDATE lms_live_sessions
         SET whiteboard_state = $1, whiteboard_updated_at = CURRENT_TIMESTAMP
         WHERE session_id = $2 AND org_id = $3
         RETURNING session_id`,
        [JSON.stringify(state), sessionId, orgId]
      );

      if (res.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Session not found' } }, 404);
      }

      return c.json({ success: true, data: { sessionId, cleared: true } });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'CLEAR_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }
}
