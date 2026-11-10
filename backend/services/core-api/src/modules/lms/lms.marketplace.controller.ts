/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * LMS Marketplace & Global Student Courses Controller
 * Public Course Catalog, Cross-Org Enrollments & Student Course Purchase
 */

import { Context } from 'hono';
import { db } from '../../core/db/pool';
import { publicErrorMessage } from '../../core/http/error-response';

export class LmsMarketplaceController {
  /**
   * Public marketplace catalog: lists all published and public courses across all organizations.
   */
  public static async listMarketplaceCourses(c: Context) {
    const q = c.req.query('q') || c.req.query('search') || c.req.query('query');
    const category = c.req.query('category');
    const difficulty = c.req.query('difficulty');
    const isFree = c.req.query('free');
    const limit = Math.min(Number(c.req.query('limit') || 20), 50);
    const offset = Number(c.req.query('offset') || 0);

    try {
      let query = `
        SELECT c.*, o.name AS institution_name, o.slug AS institution_slug
        FROM lms_courses c
        JOIN organizations o ON c.org_id::text = o.id::text
        WHERE c.is_published = TRUE
          AND c.visibility = 'PUBLIC'
          AND o.is_active = TRUE
          AND o.verification_status = 'VERIFIED'
      `;
      const params: any[] = [];

      if (q) {
        params.push(`%${q.toLowerCase()}%`);
        query += ` AND (LOWER(c.title) LIKE $${params.length} OR LOWER(c.description) LIKE $${params.length} OR LOWER(c.instructor_name) LIKE $${params.length})`;
      }
      if (category) {
        params.push(category);
        query += ` AND c.category = $${params.length}`;
      }
      if (difficulty) {
        params.push(difficulty);
        query += ` AND c.difficulty_level = $${params.length}`;
      }
      if (isFree !== undefined) {
        params.push(isFree === 'true');
        query += ` AND c.is_free = $${params.length}`;
      }

      query += ` ORDER BY c.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
      params.push(limit, offset);

      const res = await db.query(query, params);
      return c.json({
        success: true,
        data: {
          total: res.rows.length,
          courses: res.rows,
          pagination: { limit, offset },
        },
      });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'MARKETPLACE_QUERY_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  /**
   * Enrolls in or purchases a course. Generates invoice for paid courses.
   */
  public static async purchaseCourse(c: Context) {
    const user = c.get('user');
    const studentId = user?.userId;
    const courseId = c.req.param('course_id') || '';

    if (!studentId) {
      return c.json({ success: false, error: { code: 'UNAUTHORIZED', message: 'User must be authenticated' } }, 401);
    }

    try {
      // 1. Fetch course details
      const courseRes = await db.query('SELECT * FROM lms_courses WHERE course_id = $1', [courseId]);
      if (courseRes.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Course not found' } }, 404);
      }
      const course = courseRes.rows[0];

      if (!course.is_published) {
        return c.json({ success: false, error: { code: 'COURSE_UNAVAILABLE', message: 'Course is not currently open for enrollment' } }, 400);
      }

      // Check Privacy: If PRIVATE, student must belong to the institution
      if (course.visibility === 'PRIVATE') {
        const memCheck = await db.query(
          'SELECT id FROM organization_members WHERE org_id = $1 AND user_id = $2 AND is_active = TRUE',
          [course.org_id, studentId]
        );
        if (memCheck.rows.length === 0) {
          return c.json({
            success: false,
            error: {
              code: 'PRIVATE_COURSE_RESTRICTED',
              message: 'This course is restricted to registered members of this institution only',
            },
          }, 403);
        }
      }

      // 2. Check if already enrolled
      const existing = await db.query(
        'SELECT * FROM lms_enrollments WHERE student_id = $1 AND course_id = $2',
        [studentId, courseId]
      );
      if (existing.rows.length > 0) {
        return c.json({
          success: true,
          message: 'Already enrolled in this course',
          data: { enrollment: existing.rows[0], alreadyEnrolled: true },
        });
      }

      const enrollmentId = `enr_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const workspaceId = course.workspace_id || 'ws_default';
      const isFreeCourse = Boolean(course.is_free) || Number(course.price || 0) === 0;

      // 3. Create Enrollment in PostgreSQL
      const enrollRes = await db.query(
        `INSERT INTO lms_enrollments (
           enrollment_id, student_id, course_id, org_id, workspace_id,
           status, completion_percentage
         ) VALUES ($1, $2, $3, $4, $5, 'active', 0.00) RETURNING *`,
        [enrollmentId, studentId, courseId, course.org_id, workspaceId]
      );

      // Increment enrollment count
      await db.query(
        'UPDATE lms_courses SET enrollment_count = enrollment_count + 1 WHERE course_id = $1',
        [courseId]
      );

      // 4. If paid, create invoice in Books (Rule 09 Cross-Module Mesh)
      let invoiceRecord = null;
      if (!isFreeCourse) {
        const invoiceNum = `INV-LMS-${Date.now().toString().slice(-6)}`;
        const amount = Number(course.discount_price || course.price);
        const taxAmount = Number((amount * 0.18).toFixed(2));
        const lineItems = JSON.stringify([{ description: course.title, qty: 1, unitPrice: amount }]);

        const invRes = await db.query(
          `INSERT INTO books_invoices (
             org_id, invoice_number, customer_name, customer_email,
             subtotal_amount, total_amount, tax_amount, paid_amount,
             status, line_items, source_module, source_ref_id,
             paid_at, payment_method
           ) VALUES ($1, $2, $3, $4, $5, $5, $6, $5, 'PAID', $7::jsonb, 'lms', $8, CURRENT_TIMESTAMP, 'ONLINE')
           RETURNING *`,
          [course.org_id, invoiceNum, user?.fullName || 'Student', user?.email || null, amount, taxAmount, lineItems, course.id]
        );
        invoiceRecord = invRes.rows[0];
      }

      return c.json(
        {
          success: true,
          message: isFreeCourse ? 'Enrolled in free course successfully' : 'Course purchased and enrolled successfully',
          data: {
            enrollment: enrollRes.rows[0],
            invoice: invoiceRecord,
            courseTitle: course.title,
            isFree: isFreeCourse,
          },
        },
        201
      );
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'PURCHASE_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  /**
   * Returns all courses the student is enrolled in across ANY institution.
   */
  public static async getMyCourses(c: Context) {
    const user = c.get('user');
    const studentId = user?.userId;

    if (!studentId) {
      return c.json({ success: false, error: { code: 'UNAUTHORIZED', message: 'User must be authenticated' } }, 401);
    }

    try {
      const res = await db.query(
        `SELECT e.*, c.title AS course_title, c.subtitle, c.thumbnail_url, c.instructor_name,
                c.total_lessons_count, c.category, c.difficulty_level, c.visibility,
                o.name AS institution_name, o.slug AS institution_slug
         FROM lms_enrollments e
         JOIN lms_courses c ON e.course_id = c.course_id
         JOIN organizations o ON c.org_id::text = o.id::text
         WHERE e.student_id = $1
         ORDER BY e.last_accessed_at DESC`,
        [studentId]
      );

      return c.json({
        success: true,
        data: {
          total: res.rows.length,
          courses: res.rows,
        },
      });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'GET_MY_COURSES_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }
}
