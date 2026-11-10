/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * LMS Student & Enrollments Controller
 * Profiles, Course Enrollments, and Granular Lesson Progress
 */

import { Context } from 'hono';
import { db } from '../../core/db/pool';
import { publicErrorMessage } from '../../core/http/error-response';

export class LmsStudentController {
  public static async getProfile(c: Context) {
    const user = c.get('user');
    const orgId = c.get('orgId') || user?.orgId;
    const studentId = user?.userId;

    try {
      const res = await db.query(
        'SELECT * FROM lms_student_profiles WHERE org_id = $1 AND student_id = $2',
        [orgId, studentId]
      );
      if (res.rows.length === 0) {
        return c.json({ success: true, data: null, message: 'Profile not yet initialized' });
      }
      return c.json({ success: true, data: res.rows[0] });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'PROFILE_QUERY_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async upsertProfile(c: Context) {
    const user = c.get('user');
    const orgId = c.get('orgId') || user?.orgId;
    const studentId = user?.userId;
    const body = await c.req.json();
    const workspaceId = body.workspaceId || 'ws_default';

    try {
      const res = await db.query(
        `INSERT INTO lms_student_profiles (
           student_id, org_id, workspace_id, full_name, email, phone,
           avatar_url, bio, timezone, preferred_language, current_grade_level, target_exam_goal
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
         ON CONFLICT (student_id) DO UPDATE SET
           full_name = EXCLUDED.full_name,
           phone = COALESCE(EXCLUDED.phone, lms_student_profiles.phone),
           bio = COALESCE(EXCLUDED.bio, lms_student_profiles.bio),
           preferred_language = EXCLUDED.preferred_language,
           current_grade_level = COALESCE(EXCLUDED.current_grade_level, lms_student_profiles.current_grade_level),
           target_exam_goal = COALESCE(EXCLUDED.target_exam_goal, lms_student_profiles.target_exam_goal),
           updated_at = CURRENT_TIMESTAMP
         RETURNING *`,
        [
          studentId, orgId, workspaceId, body.fullName || user?.email, body.email || user?.email,
          body.phone || null, body.avatarUrl || null, body.bio || null, body.timezone || 'Asia/Kolkata',
          body.preferredLanguage || 'hi', body.currentGradeLevel || null, body.targetExamGoal || null,
        ]
      );
      return c.json({ success: true, data: res.rows[0] });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'PROFILE_UPSERT_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async enroll(c: Context) {
    const user = c.get('user');
    const orgId = c.get('orgId') || user?.orgId;
    const studentId = user?.userId;
    const courseId = c.req.param('course_id') || '';
    const enrollmentId = `enr_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const workspaceId = 'ws_default';

    try {
      const res = await db.query(
        `INSERT INTO lms_enrollments (enrollment_id, student_id, course_id, org_id, workspace_id, status)
         VALUES ($1, $2, $3, $4, $5, 'active')
         ON CONFLICT (student_id, course_id) DO UPDATE SET status = 'active'
         RETURNING *`,
        [enrollmentId, studentId, courseId, orgId, workspaceId]
      );

      // Increment enrollment count on course
      await db.query(
        'UPDATE lms_courses SET enrollment_count = enrollment_count + 1 WHERE course_id = $1',
        [courseId]
      );

      return c.json({ success: true, data: res.rows[0] }, 201);
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'ENROLLMENT_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async listEnrollments(c: Context) {
    const user = c.get('user');
    const orgId = c.get('orgId') || user?.orgId;
    const studentId = user?.userId;

    try {
      const res = await db.query(
        `SELECT e.*, c.title AS course_title, c.thumbnail_url, c.instructor_name, c.total_lessons_count
         FROM lms_enrollments e
         JOIN lms_courses c ON e.course_id = c.course_id
         WHERE e.org_id = $1 AND e.student_id = $2
         ORDER BY e.last_accessed_at DESC`,
        [orgId, studentId]
      );
      return c.json({ success: true, data: { total: res.rows.length, enrollments: res.rows } });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'ENROLLMENTS_QUERY_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async updateProgress(c: Context) {
    const user = c.get('user');
    const orgId = c.get('orgId') || user?.orgId;
    const studentId = user?.userId;
    const body = await c.req.json();

    if (!body.courseId || !body.moduleId || !body.lessonId) {
      return c.json(
        { success: false, error: { code: 'INVALID_INPUT', message: 'courseId, moduleId, and lessonId are required' } },
        400
      );
    }

    const progressId = `prog_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const workspaceId = 'ws_default';
    const isCompleted = Boolean(body.isCompleted);

    try {
      const res = await db.query(
        `INSERT INTO lms_lesson_progress (
           progress_id, student_id, course_id, module_id, lesson_id,
           org_id, workspace_id, watched_seconds, total_seconds,
           is_completed, completion_timestamp, last_playback_position
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
         ON CONFLICT (student_id, lesson_id) DO UPDATE SET
           watched_seconds = EXCLUDED.watched_seconds,
           is_completed = EXCLUDED.is_completed,
           completion_timestamp = CASE WHEN EXCLUDED.is_completed THEN CURRENT_TIMESTAMP ELSE lms_lesson_progress.completion_timestamp END,
           last_playback_position = EXCLUDED.last_playback_position,
           updated_at = CURRENT_TIMESTAMP
         RETURNING *`,
        [
          progressId, studentId, body.courseId, body.moduleId, body.lessonId,
          orgId, workspaceId, Number(body.watchedSeconds || 0), Number(body.totalSeconds || 0),
          isCompleted, isCompleted ? new Date() : null, Number(body.lastPlaybackPosition || 0),
        ]
      );
      return c.json({ success: true, data: res.rows[0] });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'PROGRESS_UPDATE_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }
}
