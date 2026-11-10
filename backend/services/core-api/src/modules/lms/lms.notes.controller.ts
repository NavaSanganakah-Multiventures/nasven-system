/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * LMS Self-Study Notes & Personalized Learning Paths Controller
 */

import { Context } from 'hono';
import { db } from '../../core/db/pool';
import { publicErrorMessage } from '../../core/http/error-response';

export class LmsNotesController {
  public static async listNotes(c: Context) {
    const user = c.get('user');
    const orgId = c.get('orgId') || user?.orgId;
    const studentId = user?.userId;
    const courseId = c.req.query('course_id');

    try {
      let query = 'SELECT * FROM lms_student_notes WHERE org_id = $1 AND student_id = $2';
      const params: any[] = [orgId, studentId];

      if (courseId) {
        params.push(courseId);
        query += ` AND course_id = $${params.length}`;
      }
      query += ' ORDER BY is_pinned DESC, updated_at DESC';

      const res = await db.query(query, params);
      return c.json({ success: true, data: { total: res.rows.length, notes: res.rows } });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'LIST_NOTES_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async createNote(c: Context) {
    const user = c.get('user');
    const orgId = c.get('orgId') || user?.orgId;
    const studentId = user?.userId;
    const body = await c.req.json();

    if (!body.title || !body.contentMarkdown) {
      return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'title and contentMarkdown are required' } }, 400);
    }

    const noteId = `not_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const workspaceId = 'ws_default';

    try {
      const res = await db.query(
        `INSERT INTO lms_student_notes (note_id, student_id, course_id, lesson_id, org_id, workspace_id, title, content_markdown, tags, is_pinned, color_label)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING *`,
        [
          noteId, studentId, body.courseId || null, body.lessonId || null, orgId, workspaceId,
          body.title, body.contentMarkdown, JSON.stringify(body.tags || []),
          Boolean(body.isPinned), body.colorLabel || 'amber',
        ]
      );
      return c.json({ success: true, data: res.rows[0] }, 201);
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'CREATE_NOTE_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async deleteNote(c: Context) {
    const user = c.get('user');
    const studentId = user?.userId;
    const noteId = c.req.param('note_id') || '';

    try {
      const res = await db.query(
        'DELETE FROM lms_student_notes WHERE student_id = $1 AND note_id = $2 RETURNING note_id',
        [studentId, noteId]
      );
      if (res.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Note not found' } }, 404);
      }
      return c.json({ success: true, message: 'Note deleted successfully' });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'DELETE_NOTE_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async getLearningPath(c: Context) {
    const user = c.get('user');
    const orgId = c.get('orgId') || user?.orgId;
    const studentId = user?.userId;

    try {
      const res = await db.query(
        'SELECT * FROM lms_learning_paths WHERE org_id = $1 AND student_id = $2 ORDER BY updated_at DESC LIMIT 1',
        [orgId, studentId]
      );
      return c.json({ success: true, data: res.rows[0] || null });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'LEARNING_PATH_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async setLearningPath(c: Context) {
    const user = c.get('user');
    const orgId = c.get('orgId') || user?.orgId;
    const studentId = user?.userId;
    const body = await c.req.json();

    if (!body.targetGoal) {
      return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'targetGoal is required' } }, 400);
    }

    const pathId = `pth_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const workspaceId = 'ws_default';

    try {
      const res = await db.query(
        `INSERT INTO lms_learning_paths (path_id, student_id, org_id, workspace_id, target_goal, recommended_courses, weekly_study_goal_hours, ai_feedback_summary)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (student_id, target_goal) DO UPDATE SET
           recommended_courses = EXCLUDED.recommended_courses,
           weekly_study_goal_hours = EXCLUDED.weekly_study_goal_hours,
           ai_feedback_summary = EXCLUDED.ai_feedback_summary,
           updated_at = CURRENT_TIMESTAMP
         RETURNING *`,
        [
          pathId, studentId, orgId, workspaceId, body.targetGoal,
          JSON.stringify(body.recommendedCourses || []), Number(body.weeklyStudyGoalHours || 7.0),
          body.aiFeedbackSummary || 'Consistent daily study of shastras and modern computing recommended.',
        ]
      );
      return c.json({ success: true, data: res.rows[0] });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'SET_PATH_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }
}
