/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * LMS Controller - Gurukul/University ERP Engine
 * Live PostgreSQL 17 Direct Queries & Dynamic JSONB Terminology
 */

import { Context } from 'hono';
import { db } from '../../core/db/pool';
import { publicErrorMessage } from '../../core/http/error-response';

export class LmsController {
  public static async listCourses(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    try {
      const coursesRes = await db.query(
        `SELECT * FROM lms_courses WHERE org_id = $1 ORDER BY created_at DESC`,
        [orgId]
      );

      const orgRes = await db.query(
        'SELECT terminology_config FROM organizations WHERE id = $1',
        [orgId]
      );

      const terminology = orgRes.rows[0]?.terminology_config || {
        course: 'Course',
        instructor: 'Instructor',
        student: 'Student',
      };

      return c.json({
        success: true,
        data: {
          total: coursesRes.rows.length,
          courses: coursesRes.rows,
          terminology,
        },
      });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'QUERY_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async createCourse(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const body = await c.req.json();

    if (!body.title) {
      return c.json(
        { success: false, error: { code: 'INVALID_INPUT', message: 'title is required' } },
        400
      );
    }

    try {
      const res = await db.query(
        `INSERT INTO lms_courses (org_id, title, code, description, is_published)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [orgId, body.title, body.code || null, body.description || null, Boolean(body.isPublished)]
      );
      return c.json({ success: true, data: res.rows[0] }, 201);
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'INSERT_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async deleteCourse(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const id = c.req.param('id') || '';

    try {
      const res = await db.query(
        'DELETE FROM lms_courses WHERE org_id = $1 AND id = $2 RETURNING id',
        [orgId, id]
      );
      if (res.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Course not found' } }, 404);
      }
      return c.json({ success: true, message: 'Course deleted successfully' });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'DELETE_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async updateTerminology(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const body = await c.req.json();

    try {
      const res = await db.query(
        `UPDATE organizations
         SET terminology_config = $2
         WHERE id = $1
         RETURNING terminology_config`,
        [orgId, JSON.stringify(body)]
      );
      return c.json({ success: true, data: res.rows[0]?.terminology_config });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'UPDATE_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }
}
