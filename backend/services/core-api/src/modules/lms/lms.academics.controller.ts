/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * LMS Academics Controller: Timetable, Grades & Notice Board
 * Sub-250 Lines Modular Architecture
 */

import { Context } from 'hono';
import { db } from '../../core/db/pool';
import { publicErrorMessage } from '../../core/http/error-response';

export class LmsAcademicsController {
  // 1. Timetable Slots
  public static async createTimetableSlot(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const body = await c.req.json();
    const subjectName = body.subjectName || body.subject;
    const dayOfWeek = (body.dayOfWeek ? String(body.dayOfWeek) : 'MONDAY').toUpperCase();
    const periodNumber = Number(body.periodNumber || 1);

    if (!body.batchId || !subjectName) {
      return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'batchId and subjectName required' } }, 400);
    }
    const slotId = `slot_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    try {
      const res = await db.query(
        `INSERT INTO lms_timetable_slots (
           slot_id, org_id, batch_id, day_of_week, period_number, start_time, end_time,
           subject_name, teacher_name, room_number, course_id
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
         ON CONFLICT (batch_id, day_of_week, period_number) DO UPDATE SET
           subject_name = EXCLUDED.subject_name, teacher_name = EXCLUDED.teacher_name,
           start_time = EXCLUDED.start_time, end_time = EXCLUDED.end_time
         RETURNING *`,
        [
          slotId, orgId, body.batchId, dayOfWeek, periodNumber,
          body.startTime || '09:00', body.endTime || '09:45', subjectName,
          body.teacherName || null, body.roomNumber || null, body.courseId || null,
        ]
      );
      const row = res.rows[0] || {};
      return c.json({ success: true, data: { ...row, id: slotId, slotId } }, 201);
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'TIMETABLE_CREATE_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async getTimetable(c: Context) {
    const batchId = c.req.query('batch_id') || c.req.query('batchId');
    const day = c.req.query('day');
    const user = c.get('user');

    try {
      let query = `
        SELECT t.*, b.name AS batch_name
        FROM lms_timetable_slots t
        JOIN lms_batches b ON t.batch_id = b.batch_id
        WHERE 1=1
      `;
      const params: any[] = [];

      if (batchId) {
        params.push(batchId);
        query += ` AND t.batch_id = $${params.length}`;
      } else {
        params.push(user?.userId);
        query += ` AND t.batch_id IN (SELECT batch_id FROM lms_batch_students WHERE student_id = $${params.length})`;
      }

      if (day) {
        params.push(day.toUpperCase());
        query += ` AND t.day_of_week = $${params.length}`;
      }

      query += ' ORDER BY t.day_of_week, t.period_number ASC';
      const res = await db.query(query, params);
      return c.json({
        success: true,
        data: {
          total: res.rows.length,
          slots: res.rows,
          routine: res.rows,
        },
      });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'GET_TIMETABLE_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  // 2. Report Cards & Grades
  public static async recordGrade(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const body = await c.req.json();
    const subjectName = body.subjectName || body.subject;

    if (!body.studentId || !body.batchId || !body.examName || !subjectName) {
      return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'studentId, batchId, examName, subjectName required' } }, 400);
    }
    const gradeId = `grd_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const maxMarks = Number(body.maxMarks || 100);
    const marksObtained = Number(body.marksObtained || 0);
    const pct = (marksObtained / maxMarks) * 100;
    const letter = body.gradeLetter || body.grade || (pct >= 90 ? 'A+' : pct >= 75 ? 'A' : pct >= 60 ? 'B' : pct >= 40 ? 'C' : 'F');

    try {
      const res = await db.query(
        `INSERT INTO lms_exam_grades (
           grade_id, org_id, batch_id, student_id, exam_name, subject_name,
           max_marks, marks_obtained, grade_letter, teacher_remarks
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *`,
        [gradeId, orgId, body.batchId, body.studentId, body.examName, subjectName, maxMarks, marksObtained, letter, body.teacherRemarks || body.remarks || null]
      );
      const row = res.rows[0] || {};
      return c.json({ success: true, data: { ...row, id: gradeId, gradeId } }, 201);
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'RECORD_GRADE_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async getMyGrades(c: Context) {
    const user = c.get('user');
    const studentId = user?.userId;
    try {
      const res = await db.query(
        `SELECT g.*, b.name AS batch_name, b.grade_level
         FROM lms_exam_grades g
         JOIN lms_batches b ON g.batch_id = b.batch_id
         WHERE g.student_id = $1
         ORDER BY g.exam_date DESC, g.exam_name ASC`,
        [studentId]
      );
      return c.json({
        success: true,
        data: {
          total: res.rows.length,
          grades: res.rows,
          reportCard: res.rows,
        },
      });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'GET_GRADES_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  // 3. School Notices & Announcements
  public static async createAnnouncement(c: Context) {
    const user = c.get('user');
    const orgId = c.get('orgId') || user?.orgId;
    const body = await c.req.json();
    if (!body.title || !body.content) {
      return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'title and content required' } }, 400);
    }
    const annId = `ann_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    try {
      const res = await db.query(
        `INSERT INTO lms_school_announcements (announcement_id, org_id, batch_id, title, content, priority, author_name, author_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
        [annId, orgId, body.batchId || null, body.title, body.content, body.priority || 'NORMAL', user?.fullName || 'Principal', user?.userId]
      );
      const row = res.rows[0] || {};
      return c.json({ success: true, data: { ...row, id: annId, announcementId: annId } }, 201);
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'ANNOUNCEMENT_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async listAnnouncements(c: Context) {
    const user = c.get('user');
    const orgId = c.get('orgId') || user?.orgId;
    try {
      const res = await db.query(
        `SELECT * FROM lms_school_announcements
         WHERE org_id = $1 OR org_id IN (SELECT org_id FROM lms_batch_students WHERE student_id = $2)
         ORDER BY published_at DESC LIMIT 30`,
        [orgId, user?.userId]
      );
      return c.json({ success: true, data: { total: res.rows.length, announcements: res.rows } });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'LIST_ANNOUNCEMENTS_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }
}
