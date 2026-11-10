/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * LMS Doubt Solving Q&A Forum Controller
 * Questions, Mentor Answers, Upvotes & Accepted Solutions
 */

import { Context } from 'hono';
import { db } from '../../core/db/pool';
import { publicErrorMessage } from '../../core/http/error-response';

export class LmsDoubtsController {
  public static async listDoubts(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const courseId = c.req.query('course_id');
    const status = c.req.query('status');

    try {
      let query = 'SELECT * FROM lms_doubts WHERE org_id = $1';
      const params: any[] = [orgId];

      if (courseId) {
        params.push(courseId);
        query += ` AND course_id = $${params.length}`;
      }
      if (status) {
        params.push(status);
        query += ` AND status = $${params.length}`;
      }
      query += ' ORDER BY created_at DESC';

      const res = await db.query(query, params);
      return c.json({ success: true, data: { total: res.rows.length, doubts: res.rows } });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'LIST_DOUBTS_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async getDoubt(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const doubtId = c.req.param('doubt_id') || '';

    try {
      const doubtRes = await db.query(
        'SELECT * FROM lms_doubts WHERE org_id = $1 AND doubt_id = $2',
        [orgId, doubtId]
      );
      if (doubtRes.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Doubt not found' } }, 404);
      }

      const answersRes = await db.query(
        'SELECT * FROM lms_doubt_answers WHERE doubt_id = $1 ORDER BY is_accepted_solution DESC, created_at ASC',
        [doubtId]
      );

      return c.json({
        success: true,
        data: {
          ...doubtRes.rows[0],
          answers: answersRes.rows,
        },
      });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'GET_DOUBT_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async createDoubt(c: Context) {
    const user = c.get('user');
    const orgId = c.get('orgId') || user?.orgId;
    const studentId = user?.userId;
    const body = await c.req.json();

    if (!body.title || !body.description) {
      return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'title and description are required' } }, 400);
    }

    const doubtId = `dbt_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const workspaceId = 'ws_default';

    try {
      const res = await db.query(
        `INSERT INTO lms_doubts (doubt_id, org_id, workspace_id, student_id, course_id, lesson_id, title, description, attachment_urls)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *`,
        [doubtId, orgId, workspaceId, studentId, body.courseId || null, body.lessonId || null, body.title, body.description, JSON.stringify(body.attachmentUrls || [])]
      );
      return c.json({ success: true, data: res.rows[0] }, 201);
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'CREATE_DOUBT_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async answerDoubt(c: Context) {
    const user = c.get('user');
    const doubtId = c.req.param('doubt_id') || '';
    const body = await c.req.json();

    if (!body.answerText) {
      return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'answerText is required' } }, 400);
    }

    const answerId = `ans_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const authorRole = user?.role === 'OWNER' || user?.role === 'ADMIN' ? 'acharya' : 'mentor';

    try {
      const res = await db.query(
        `INSERT INTO lms_doubt_answers (answer_id, doubt_id, author_id, author_name, author_role, answer_text)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
        [answerId, doubtId, user?.userId, body.authorName || user?.email, authorRole, body.answerText]
      );

      // Increment answers count on doubt
      await db.query(
        'UPDATE lms_doubts SET answers_count = answers_count + 1 WHERE doubt_id = $1',
        [doubtId]
      );

      return c.json({ success: true, data: res.rows[0] }, 201);
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'ANSWER_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async acceptSolution(c: Context) {
    const doubtId = c.req.param('doubt_id') || '';
    const answerId = c.req.param('answer_id') || '';

    try {
      await db.query(
        'UPDATE lms_doubt_answers SET is_accepted_solution = TRUE WHERE doubt_id = $1 AND answer_id = $2',
        [doubtId, answerId]
      );

      await db.query(
        "UPDATE lms_doubts SET is_resolved = TRUE, status = 'resolved' WHERE doubt_id = $1",
        [doubtId]
      );

      return c.json({ success: true, message: 'Answer marked as accepted solution' });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'ACCEPT_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }
}
