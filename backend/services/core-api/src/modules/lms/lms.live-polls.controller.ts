/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * LMS Live Vedika Polls & Interactions Controller
 * Real-time Audience Polling, Hand Raising, and Voting
 */

import { Context } from 'hono';
import { db } from '../../core/db/pool';
import { publicErrorMessage } from '../../core/http/error-response';

export class LmsLivePollsController {
  public static async raiseHand(c: Context) {
    const user = c.get('user');
    const studentId = user?.userId;
    const sessionId = c.req.param('session_id') || '';
    const body = await c.req.json().catch(() => ({}));
    const isHandRaised = body.isHandRaised !== undefined ? Boolean(body.isHandRaised) : true;

    try {
      const res = await db.query(
        `UPDATE lms_live_attendees
         SET is_hand_raised = $1, hand_raised_at = CASE WHEN $1 THEN CURRENT_TIMESTAMP ELSE NULL END
         WHERE session_id = $2 AND student_id = $3
         RETURNING *`,
        [isHandRaised, sessionId, studentId]
      );
      return c.json({ success: true, data: res.rows[0] });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'HAND_RAISE_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async createPoll(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const sessionId = c.req.param('session_id') || '';
    const body = await c.req.json();

    if (!body.questionText || !body.options) {
      return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'questionText and options are required' } }, 400);
    }

    const pollId = `poll_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const workspaceId = 'ws_default';

    try {
      const res = await db.query(
        `INSERT INTO lms_live_polls (poll_id, session_id, org_id, workspace_id, question_text, options, correct_option_id, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'active') RETURNING *`,
        [pollId, sessionId, orgId, workspaceId, body.questionText, JSON.stringify(body.options), body.correctOptionId || null]
      );
      return c.json({ success: true, data: res.rows[0] }, 201);
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'CREATE_POLL_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async votePoll(c: Context) {
    const user = c.get('user');
    const studentId = user?.userId;
    const pollId = c.req.param('poll_id') || '';
    const body = await c.req.json();

    if (body.selectedOptionId === undefined) {
      return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'selectedOptionId is required' } }, 400);
    }

    const voteId = `vote_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    try {
      const res = await db.query(
        `INSERT INTO lms_live_poll_votes (vote_id, poll_id, student_id, selected_option_id)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (poll_id, student_id) DO UPDATE SET selected_option_id = EXCLUDED.selected_option_id, voted_at = CURRENT_TIMESTAMP
         RETURNING *`,
        [voteId, pollId, studentId, Number(body.selectedOptionId)]
      );
      return c.json({ success: true, data: res.rows[0] });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'VOTE_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }
}
