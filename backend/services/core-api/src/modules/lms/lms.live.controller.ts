/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * LMS Live Vedika Controller
 * LiveKit WebRTC Live Classrooms, Attendance & Token Generation
 */

import { Context } from 'hono';
import jwt from 'jsonwebtoken';
import { db } from '../../core/db/pool';
import { env } from '../../core/config/env';
import { publicErrorMessage } from '../../core/http/error-response';

export class LmsLiveController {
  public static async listSessions(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const status = c.req.query('status');

    try {
      let query = 'SELECT * FROM lms_live_sessions WHERE org_id = $1';
      const params: any[] = [orgId];

      if (status) {
        params.push(status);
        query += ` AND status = $${params.length}`;
      }
      query += ' ORDER BY scheduled_start ASC';

      const res = await db.query(query, params);
      return c.json({ success: true, data: { total: res.rows.length, sessions: res.rows } });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'LIST_SESSIONS_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async getSession(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const sessionId = c.req.param('session_id') || '';

    try {
      const res = await db.query(
        'SELECT * FROM lms_live_sessions WHERE session_id = $1 AND org_id = $2',
        [sessionId, orgId]
      );
      if (res.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Session not found' } }, 404);
      }
      return c.json({ success: true, data: res.rows[0] });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'GET_SESSION_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async createSession(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const body = await c.req.json();

    if (!body.title || !body.instructorName || !body.scheduledStart || !body.scheduledEnd) {
      return c.json(
        { success: false, error: { code: 'INVALID_INPUT', message: 'title, instructorName, scheduledStart, scheduledEnd required' } },
        400
      );
    }

    const sessionId = `live_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const workspaceId = body.workspaceId || 'ws_default';
    const webrtcRoomId = body.webrtcRoomId || `room_${sessionId}`;

    try {
      const res = await db.query(
        `INSERT INTO lms_live_sessions (
           session_id, org_id, workspace_id, course_id, title, topic_description,
           instructor_name, scheduled_start, scheduled_end, status, webrtc_room_id,
           is_interactive_doubt_allowed, is_chat_enabled
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'scheduled', $10, $11, $12)
         RETURNING *`,
        [
          sessionId, orgId, workspaceId, body.courseId || null, body.title, body.topicDescription || null,
          body.instructorName, body.scheduledStart, body.scheduledEnd, webrtcRoomId,
          body.isInteractiveDoubtAllowed !== false, body.isChatEnabled !== false,
        ]
      );
      return c.json({ success: true, data: res.rows[0] }, 201);
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'CREATE_SESSION_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async generateToken(c: Context) {
    const user = c.get('user');
    const orgId = c.get('orgId') || user?.orgId;
    const sessionId = c.req.param('session_id') || '';

    try {
      const sessRes = await db.query(
        'SELECT * FROM lms_live_sessions WHERE session_id = $1 AND org_id = $2',
        [sessionId, orgId]
      );
      if (sessRes.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Session not found' } }, 404);
      }
      const session = sessRes.rows[0];

      const isInstructor = user.role === 'OWNER' || user.role === 'ADMIN' || user.role === 'MANAGER' ||
        user.fullName === session.instructor_name;

      const payload = {
        iss: env.LIVEKIT_API_KEY,
        sub: user.userId,
        name: user.fullName || user.email,
        video: {
          room: session.webrtc_room_id,
          roomJoin: true,
          canPublish: isInstructor,
          canSubscribe: true,
          canPublishData: true,
        },
        metadata: JSON.stringify({
          role: user.role,
          orgId,
          isInstructor,
        }),
      };

      const token = jwt.sign(payload, env.LIVEKIT_API_SECRET, {
        expiresIn: '6h',
        notBefore: 0,
      });

      return c.json({
        success: true,
        data: {
          sessionId: session.session_id,
          roomName: session.webrtc_room_id,
          livekitUrl: env.LIVEKIT_URL,
          token,
          identity: user.userId,
          participantName: user.fullName || user.email,
          isInstructor,
          canPublish: isInstructor,
        },
      });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'GENERATE_TOKEN_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async joinSession(c: Context) {
    const user = c.get('user');
    const orgId = c.get('orgId') || user?.orgId;
    const studentId = user?.userId;
    const sessionId = c.req.param('session_id') || '';
    const attendanceId = `att_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const workspaceId = 'ws_default';

    try {
      const res = await db.query(
        `INSERT INTO lms_live_attendees (attendance_id, session_id, student_id, org_id, workspace_id, joined_at)
         VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP)
         ON CONFLICT (session_id, student_id) DO UPDATE SET joined_at = CURRENT_TIMESTAMP
         RETURNING *`,
        [attendanceId, sessionId, studentId, orgId, workspaceId]
      );
      return c.json({ success: true, data: res.rows[0] });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'JOIN_SESSION_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async endSession(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const sessionId = c.req.param('session_id') || '';

    try {
      const res = await db.query(
        `UPDATE lms_live_sessions
         SET status = 'completed', actual_end = CURRENT_TIMESTAMP
         WHERE session_id = $1 AND org_id = $2
         RETURNING *`,
        [sessionId, orgId]
      );
      if (res.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Session not found' } }, 404);
      }
      return c.json({ success: true, data: res.rows[0] });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'END_SESSION_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async listAttendees(c: Context) {
    const sessionId = c.req.param('session_id') || '';

    try {
      const res = await db.query(
        `SELECT a.attendance_id, a.session_id, a.student_id, a.joined_at, a.left_at,
                a.is_hand_raised, a.hand_raised_at, a.can_draw,
                u.full_name as student_name, u.email as student_email
         FROM lms_live_attendees a
         LEFT JOIN users u ON a.student_id = u.id::text
         WHERE a.session_id = $1
         ORDER BY a.is_hand_raised DESC, a.joined_at ASC`,
        [sessionId]
      );
      return c.json({
        success: true,
        data: {
          total: res.rows.length,
          attendees: res.rows,
          handRaisedCount: res.rows.filter((r) => r.is_hand_raised).length,
        },
      });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'LIST_ATTENDEES_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }
}
