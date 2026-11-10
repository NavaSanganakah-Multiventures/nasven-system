/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * LMS School Management Controller: Batches & Attendance
 * Sub-250 Lines Modular Architecture
 */

import { Context } from 'hono';
import { db } from '../../core/db/pool';
import { EventBus } from '../../core/events/event.bus';
import { asContactId, resolveContactIdForUser } from '../../core/mesh/contact-resolver';
import { publicErrorMessage } from '../../core/http/error-response';

export class LmsSchoolController {
  // 1. Batches / Classes
  public static async listBatches(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    try {
      const res = await db.query(
        'SELECT * FROM lms_batches WHERE org_id = $1 AND is_active = TRUE ORDER BY name ASC',
        [orgId]
      );
      return c.json({ success: true, data: { total: res.rows.length, batches: res.rows } });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'LIST_BATCHES_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async createBatch(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const body = await c.req.json();
    if (!body.name || !body.gradeLevel) {
      return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'name and gradeLevel required' } }, 400);
    }
    const batchId = `bat_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    try {
      const res = await db.query(
        `INSERT INTO lms_batches (batch_id, org_id, name, grade_level, academic_year, room_number, class_teacher_name, capacity)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
        [batchId, orgId, body.name, body.gradeLevel, body.academicYear || '2026-2027', body.roomNumber || null, body.classTeacherName || null, Number(body.capacity || 40)]
      );
      const row = res.rows[0] || {};
      return c.json({ success: true, data: { ...row, id: batchId, batchId: batchId } }, 201);
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'CREATE_BATCH_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async enrollStudentInBatch(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const batchId = c.req.param('batch_id') || '';
    const body = await c.req.json();
    if (!body.studentId) {
      return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'studentId is required' } }, 400);
    }
    const id = `bs_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;

    // A non-UUID value would hit a UUID column and surface as a 22P02 500.
    const rawContactId = body.contactId ?? body.contact_id ?? null;
    const contactId = asContactId(rawContactId);
    if (rawContactId && !contactId) {
      return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'contactId must be a UUID' } }, 400);
    }

    try {
      // Mesh link: explicit contact, else the CRM contact behind the student.
      const linkedContactId = contactId || (await resolveContactIdForUser(orgId, body.studentId));

      const res = await db.query(
        `INSERT INTO lms_batch_students (
           id, org_id, batch_id, student_id, contact_id, roll_number, admission_number,
           guardian_name, guardian_phone, guardian_email, date_of_birth, blood_group, address
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
         ON CONFLICT (batch_id, student_id) DO UPDATE SET
           contact_id = COALESCE(EXCLUDED.contact_id, lms_batch_students.contact_id),
           roll_number = EXCLUDED.roll_number, guardian_phone = EXCLUDED.guardian_phone
         RETURNING *`,
        [
          id, orgId, batchId, body.studentId, linkedContactId, body.rollNumber || null, body.admissionNumber || null,
          body.guardianName || null, body.guardianPhone || null, body.guardianEmail || null,
          body.dateOfBirth || null, body.bloodGroup || null, body.address || null,
        ]
      );
      return c.json({ success: true, data: res.rows[0] }, 201);
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'BATCH_ENROLL_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async listBatchStudents(c: Context) {
    const batchId = c.req.param('batch_id') || '';
    try {
      const res = await db.query(
        `SELECT bs.*, u.full_name, u.email, u.phone
         FROM lms_batch_students bs
         JOIN users u ON bs.student_id = u.id
         WHERE bs.batch_id = $1 AND bs.is_active = TRUE
         ORDER BY bs.roll_number ASC, u.full_name ASC`,
        [batchId]
      );
      return c.json({ success: true, data: { total: res.rows.length, students: res.rows } });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'LIST_BATCH_STUDENTS_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  // 2. Daily Attendance
  public static async recordAttendance(c: Context) {
    const user = c.get('user');
    const orgId = c.get('orgId') || user?.orgId;
    const body = await c.req.json();
    const batchId = body.batchId;
    const records: Array<{ studentId: string; status?: string; remarks?: string }> =
      body.records || (body.studentId ? [{ studentId: body.studentId, status: body.status, remarks: body.remarks }] : []);
    const date = body.date || body.attendanceDate || new Date().toISOString().split('T')[0];

    if (!batchId || records.length === 0) {
      return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'batchId and student records required' } }, 400);
    }

    try {
      for (const rec of records) {
        const attId = `att_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
        await db.query(
          `INSERT INTO lms_daily_attendance (attendance_id, org_id, batch_id, student_id, attendance_date, status, remarks, marked_by_user_id)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           ON CONFLICT (batch_id, student_id, attendance_date) DO UPDATE SET
             status = EXCLUDED.status, remarks = EXCLUDED.remarks`,
          [attId, orgId, batchId, rec.studentId, date, rec.status || 'PRESENT', rec.remarks || null, user?.userId]
        );
      }
      // AI Staff: publish the domain event. Fire-and-forget — the response
      // never waits for the event loop, and a failure here cannot fail the request.
      void EventBus.enqueue({
        orgId,
        eventType: 'attendance.marked',
        entityType: 'lms_batch',
        entityId: batchId,
        payload: { batch_id: batchId, attendance_date: date, records: records.length },
      });

      return c.json({ success: true, message: `Attendance recorded for ${records.length} students`, data: { count: records.length } });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'ATTENDANCE_RECORD_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async getMyAttendance(c: Context) {
    const user = c.get('user');
    const studentId = user?.userId;
    try {
      const res = await db.query(
        `SELECT da.*, b.name AS batch_name, b.grade_level
         FROM lms_daily_attendance da
         JOIN lms_batches b ON da.batch_id = b.batch_id
         WHERE da.student_id = $1
         ORDER BY da.attendance_date DESC LIMIT 60`,
        [studentId]
      );
      const total = res.rows.length;
      const present = res.rows.filter((r: any) => r.status === 'PRESENT').length;
      const percentage = total > 0 ? ((present / total) * 100).toFixed(1) : '100.0';

      return c.json({
        success: true,
        data: {
          totalRecords: total,
          attendancePercentage: Number(percentage),
          totalDays: total,
          presentDays: present,
          history: res.rows,
        },
      });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'GET_ATTENDANCE_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }
}
