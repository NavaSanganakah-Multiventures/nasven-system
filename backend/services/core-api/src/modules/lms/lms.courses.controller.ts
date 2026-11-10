/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * LMS Courses & Curriculum Controller
 * Courses, Chapters/Modules, Lessons & Full Curriculum Hierarchy
 */

import { Context } from 'hono';
import { db } from '../../core/db/pool';
import { enforceQuota } from '../subscriptions/quota.service';
import { publicErrorMessage } from '../../core/http/error-response';

export class LmsCoursesController {
  public static async listCourses(c: Context) {
    const user = c.get('user');
    const orgId = c.get('orgId') || user?.orgId;
    const category = c.req.query('category');
    const isPublished = c.req.query('published');

    try {
      let query = 'SELECT * FROM lms_courses WHERE org_id = $1';
      const params: any[] = [orgId];

      if (category) {
        params.push(category);
        query += ` AND category = $${params.length}`;
      }
      if (isPublished !== undefined) {
        params.push(isPublished === 'true');
        query += ` AND is_published = $${params.length}`;
      }
      query += ' ORDER BY created_at DESC';

      const res = await db.query(query, params);
      return c.json({ success: true, data: { total: res.rows.length, courses: res.rows } });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'LIST_COURSES_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async getCourse(c: Context) {
    const user = c.get('user');
    const orgId = c.get('orgId') || user?.orgId;
    const courseId = c.req.param('course_id') || '';

    try {
      const courseRes = await db.query('SELECT * FROM lms_courses WHERE course_id = $1', [courseId]);
      if (courseRes.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Course not found' } }, 404);
      }
      const course = courseRes.rows[0];

      // Privacy Enforcement: Private courses require same org membership or active enrollment
      if (course.visibility === 'PRIVATE' && course.org_id !== orgId) {
        const enrollment = await db.query(
          'SELECT enrollment_id FROM lms_enrollments WHERE student_id = $1 AND course_id = $2 LIMIT 1',
          [user?.userId, courseId]
        );
        if (enrollment.rows.length === 0) {
          return c.json({
            success: false,
            error: {
              code: 'COURSE_ACCESS_FORBIDDEN',
              message: 'This course is private and accessible only to registered students of this institution',
            },
          }, 403);
        }
      }

      // Fetch Modules & Lessons Hierarchy
      const modulesRes = await db.query(
        'SELECT * FROM lms_course_modules WHERE course_id = $1 ORDER BY order_index ASC',
        [courseId]
      );
      const lessonsRes = await db.query(
        'SELECT * FROM lms_course_lessons WHERE course_id = $1 ORDER BY order_index ASC',
        [courseId]
      );

      const modulesWithLessons = modulesRes.rows.map((m: any) => ({
        ...m,
        lessons: lessonsRes.rows.filter((l: any) => l.module_id === m.module_id),
      }));

      return c.json({
        success: true,
        data: {
          ...course,
          modules: modulesWithLessons,
        },
      });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'GET_COURSE_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async createCourse(c: Context) {
    const user = c.get('user');
    const orgId = c.get('orgId') || user?.orgId;
    const body = await c.req.json();

    if (!body.title) {
      return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'title is required' } }, 400);
    }

    // Subscription quota enforcement (Phase 4) — plan max_courses limit.
    const quotaBlock = await enforceQuota(c, orgId, 'courses', 'पाठ्यक्रमों');
    if (quotaBlock) return quotaBlock;

    const courseId = body.courseId || `crs_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const workspaceId = body.workspaceId || 'ws_default';
    const slug = body.slug || `${body.title.toLowerCase().replace(/[^a-z0-9]/g, '-')}-${Date.now().toString(36)}`;
    const instructorName = body.instructorName || user?.fullName || 'Acharya';
    const isFree = body.isFree !== undefined ? Boolean(body.isFree) : Number(body.price || 0) === 0;
    const isPublished = body.isPublished !== undefined ? Boolean(body.isPublished) : true;

    try {
      const res = await db.query(
        `INSERT INTO lms_courses (
           course_id, org_id, workspace_id, title, slug, subtitle, description,
           thumbnail_url, trailer_video_url, instructor_name, instructor_title,
           category, difficulty_level, language, estimated_hours, is_published, tags,
           visibility, price, discount_price, currency, is_free
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22)
         RETURNING *`,
        [
          courseId, orgId, workspaceId, body.title, slug, body.subtitle || null, body.description || null,
          body.thumbnailUrl || null, body.trailerVideoUrl || null, instructorName, body.instructorTitle || null,
          body.category || 'vedic_science', body.difficultyLevel || 'all_levels', body.language || 'hi',
          Number(body.estimatedHours || 0), isPublished, JSON.stringify(body.tags || []),
          body.visibility || 'PUBLIC', Number(body.price || 0), body.discountPrice ? Number(body.discountPrice) : null,
          body.currency || 'INR', isFree,
        ]
      );
      const row = res.rows[0] || {};
      return c.json({ success: true, data: { ...row, id: courseId, course_id: courseId } }, 201);
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'CREATE_COURSE_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async createModule(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const courseId = c.req.param('course_id') || '';
    const body = await c.req.json();

    if (!body.title) {
      return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'title is required' } }, 400);
    }

    const moduleId = `mod_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const workspaceId = body.workspaceId || 'ws_default';

    try {
      const res = await db.query(
        `INSERT INTO lms_course_modules (module_id, course_id, org_id, workspace_id, title, description, order_index, estimated_minutes)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
        [moduleId, courseId, orgId, workspaceId, body.title, body.description || null, Number(body.orderIndex || 1), Number(body.estimatedMinutes || 0)]
      );
      return c.json({ success: true, data: res.rows[0] }, 201);
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'CREATE_MODULE_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async createLesson(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const courseId = c.req.param('course_id') || '';
    const body = await c.req.json();

    if (!body.moduleId || !body.title || !body.contentType) {
      return c.json(
        { success: false, error: { code: 'INVALID_INPUT', message: 'moduleId, title, and contentType are required' } },
        400
      );
    }

    const lessonId = `lsn_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const workspaceId = body.workspaceId || 'ws_default';

    try {
      const res = await db.query(
        `INSERT INTO lms_course_lessons (
           lesson_id, module_id, course_id, org_id, workspace_id, title,
           content_type, media_url, duration_seconds, article_markdown, order_index, is_free_preview
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING *`,
        [
          lessonId, body.moduleId, courseId, orgId, workspaceId, body.title,
          body.contentType, body.mediaUrl || null, Number(body.durationSeconds || 0),
          body.articleMarkdown || null, Number(body.orderIndex || 1), Boolean(body.isFreePreview),
        ]
      );

      await db.query(
        'UPDATE lms_courses SET total_lessons_count = total_lessons_count + 1 WHERE course_id = $1',
        [courseId]
      );

      return c.json({ success: true, data: res.rows[0] }, 201);
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'CREATE_LESSON_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async deleteCourse(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const courseId = c.req.param('course_id') || '';

    try {
      const res = await db.query(
        'DELETE FROM lms_courses WHERE org_id = $1 AND course_id = $2 RETURNING course_id',
        [orgId, courseId]
      );
      if (res.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Course not found' } }, 404);
      }
      return c.json({ success: true, message: 'Course and associated modules/lessons deleted successfully' });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'DELETE_COURSE_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }
}
