/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Real-Time Calls & WebRTC Voice Controller
 */

import { Context } from 'hono';
import { db } from '../../core/db/pool';
import { publicErrorMessage } from '../../core/http/error-response';

export class CallsController {
  public static async createRoom(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const body = await c.req.json();

    const roomId = `room_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
    const callType = body.callType || 'VOICE';

    try {
      const res = await db.query(
        `INSERT INTO call_sessions (org_id, caller_id, receiver_id, room_id, call_type, status, started_at)
         VALUES ($1, $2, $3, $4, $5, $6, NOW()) RETURNING *`,
        [orgId, body.callerId || 'agent', body.receiverId || 'customer', roomId, callType, 'CONNECTED']
      );

      return c.json({
        success: true,
        data: {
          roomId,
          session: res.rows[0],
          iceServers: [
            // 1. Primary: Self-Hosted Nasven STUN Server on VPS
            { urls: process.env.STUN_SERVER_URL || 'stun:api.nasven.com:3478' },
            // Optional: Self-Hosted TURN Relay for Strict NATs
            // (credentials come from TURN_USERNAME / TURN_PASSWORD env — never hardcoded)
            ...(process.env.TURN_SERVER_URL
              ? [
                  {
                    urls: process.env.TURN_SERVER_URL,
                    username: process.env.TURN_USERNAME || 'nasven_turn_user',
                    credential: process.env.TURN_PASSWORD || '',
                  },
                ]
              : []),
            // 2. Global Low-Latency Fallbacks
            { urls: 'stun:stun.cloudflare.com:3478' },
            { urls: 'stun:stun.l.google.com:19302' },
          ],
        },
      }, 201);
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'ROOM_CREATE_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async endCall(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const sessionId = c.req.param('id');
    const body = await c.req.json();

    try {
      const res = await db.query(
        `UPDATE call_sessions
         SET status = 'COMPLETED', ended_at = NOW(), duration_seconds = $1
         WHERE id = $2 AND org_id = $3 RETURNING *`,
        [Number(body.durationSeconds || 0), sessionId, orgId]
      );

      if (res.rowCount === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Call session not found' } }, 404);
      }

      return c.json({ success: true, data: res.rows[0] });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'END_CALL_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async listCallLogs(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;

    try {
      const res = await db.query(
        'SELECT * FROM call_sessions WHERE org_id = $1 ORDER BY created_at DESC LIMIT 50',
        [orgId]
      );
      return c.json({ success: true, data: res.rows });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'FETCH_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async initiateDialer(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const body = await c.req.json();

    if (!body.phoneNumber) {
      return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'phoneNumber is required' } }, 400);
    }

    return c.json({
      success: true,
      data: {
        dialerSessionId: `dial_${Date.now()}`,
        status: 'RINGING',
        destination: body.phoneNumber,
        orgId,
      },
    });
  }
}
