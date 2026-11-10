/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * School Management ERP: Scholar Register (दाखिल-खारिज पंजी) Controller
 * Statutory Student Registry, UDISE+, Samagra ID & Admission Records
 */

import { Context } from 'hono';
import { db } from '../../core/db/pool';
import { enforceQuota } from '../subscriptions/quota.service';
import { InstitutionalPolicyService } from '../auth/institutional-policy.service';
import { publicErrorMessage } from '../../core/http/error-response';

export class LmsScholarRegisterController {
  public static async registerScholar(c: Context) {
    const user = c.get('user');
    const orgId = c.get('orgId') || user?.orgId;
    const b = await c.req.json();

    if (!b.firstName || !b.fatherName || !b.motherName || !b.dateOfBirth || !b.admissionClass || !b.contactPhone) {
      return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'firstName, fatherName, motherName, dateOfBirth, admissionClass, contactPhone required' } }, 400);
    }

    // Subscription quota enforcement (Phase 4) — plan max_students limit.
    const quotaBlock = await enforceQuota(c, orgId, 'students', 'छात्रों');
    if (quotaBlock) return quotaBlock;

    // Institutional single regular school enrollment policy enforcement
    if (b.studentId) {
      const eligibility = await InstitutionalPolicyService.checkEnrollmentEligibility(b.studentId, orgId);
      if (!eligibility.allowed) {
        return c.json(
          {
            success: false,
            error: {
              code: 'ENROLLMENT_LIMIT_EXCEEDED',
              message: eligibility.reason,
              existingSchoolName: eligibility.existingSchoolName,
              existingOrgId: eligibility.existingOrgId,
            },
          },
          400
        );
      }
    }

    const scholarId = `sch_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const year = new Date().getFullYear();

    // Auto-generate scholar_number if not provided
    let scholarNum = b.scholarNumber;
    if (!scholarNum) {
      const countRes = await db.query('SELECT COUNT(*) FROM lms_scholar_register WHERE org_id = $1', [orgId]);
      const nextSeq = String(Number(countRes.rows[0].count) + 1).padStart(4, '0');
      scholarNum = `SR-${year}-${nextSeq}`;
    }

    try {
      const res = await db.query(
        `INSERT INTO lms_scholar_register (
           scholar_id, org_id, student_id, scholar_number, udise_pen_number, samagra_id, family_id,
           aadhar_number, first_name, last_name, father_name, father_occupation, mother_name, mother_occupation,
           date_of_birth, dob_in_words, gender, category, religion, nationality, admission_date,
           admission_class, current_class, current_batch_id, previous_school_name, previous_tc_number,
           permanent_address, local_address, contact_phone, status
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29, $30)
         RETURNING *`,
        [
          scholarId, orgId, b.studentId || null, scholarNum, b.udisePenNumber || null, b.samagraId || null, b.familyId || null,
          b.aadharNumber || null, b.firstName, b.lastName || null, b.fatherName, b.fatherOccupation || null, b.motherName, b.motherOccupation || null,
          b.dateOfBirth, b.dobInWords || null, (b.gender || 'MALE').toUpperCase(), (b.category || 'GENERAL').toUpperCase(), b.religion || 'Hindu',
          b.nationality || 'Indian', b.admissionDate || new Date().toISOString().split('T')[0], b.admissionClass, b.currentClass || b.admissionClass,
          b.currentBatchId || null, b.previousSchoolName || null, b.previousTcNumber || null, b.permanentAddress || null, b.localAddress || null,
          b.contactPhone, 'STUDYING'
        ]
      );

      // Auto-enroll in batch if batchId and studentId provided
      if (b.currentBatchId && b.studentId) {
        await db.query(
          `INSERT INTO lms_batch_students (id, org_id, batch_id, student_id, roll_number, admission_number, guardian_name, guardian_phone)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8) ON CONFLICT (batch_id, student_id) DO NOTHING`,
          [`bs_${Date.now()}_${Math.random().toString(36).substring(2, 5)}`, orgId, b.currentBatchId, b.studentId, b.rollNumber || null, scholarNum, b.fatherName, b.contactPhone]
        );
      }

      const row = res.rows[0];
      return c.json({ success: true, data: { ...row, id: scholarId, scholarId } }, 201);
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'SCHOLAR_REGISTRATION_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async listScholars(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const q = c.req.query('search') || c.req.query('q');
    const classLevel = c.req.query('class');
    const status = c.req.query('status') || 'STUDYING';
    const limit = Math.min(Number(c.req.query('limit') || 50), 100);
    const offset = Number(c.req.query('offset') || 0);

    try {
      let query = 'SELECT * FROM lms_scholar_register WHERE org_id = $1';
      const params: any[] = [orgId];

      if (status !== 'ALL') {
        params.push(status.toUpperCase());
        query += ` AND status = $${params.length}`;
      }
      if (classLevel) {
        params.push(classLevel);
        query += ` AND current_class = $${params.length}`;
      }
      if (q) {
        params.push(`%${q.toLowerCase()}%`);
        query += ` AND (LOWER(first_name) LIKE $${params.length} OR LOWER(last_name) LIKE $${params.length} OR LOWER(scholar_number) LIKE $${params.length} OR samagra_id LIKE $${params.length} OR udise_pen_number LIKE $${params.length})`;
      }

      query += ` ORDER BY scholar_number ASC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
      params.push(limit, offset);

      const res = await db.query(query, params);
      return c.json({ success: true, data: { total: res.rows.length, scholars: res.rows, pagination: { limit, offset } } });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'LIST_SCHOLARS_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async getScholar(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const scholarId = c.req.param('scholar_id');

    try {
      const res = await db.query(
        'SELECT * FROM lms_scholar_register WHERE org_id = $1 AND (scholar_id = $2 OR scholar_number = $2)',
        [orgId, scholarId]
      );
      if (res.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Scholar record not found' } }, 404);
      }
      const scholar = res.rows[0];

      // Fetch issued TC if available
      const tcRes = await db.query('SELECT * FROM lms_transfer_certificates WHERE scholar_id = $1', [scholar.scholar_id]);
      const certsRes = await db.query('SELECT * FROM lms_student_certificates WHERE scholar_id = $1 ORDER BY issue_date DESC', [scholar.scholar_id]);

      return c.json({
        success: true,
        data: {
          ...scholar,
          transferCertificate: tcRes.rows[0] || null,
          certificates: certsRes.rows,
        },
      });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'GET_SCHOLAR_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async updateScholar(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const scholarId = c.req.param('scholar_id');
    const b = await c.req.json();

    try {
      const res = await db.query(
        `UPDATE lms_scholar_register SET
           current_class = COALESCE($1, current_class),
           current_batch_id = COALESCE($2, current_batch_id),
           contact_phone = COALESCE($3, contact_phone),
           local_address = COALESCE($4, local_address),
           permanent_address = COALESCE($5, permanent_address),
           status = COALESCE($6, status),
           updated_at = CURRENT_TIMESTAMP
         WHERE org_id = $7 AND (scholar_id = $8 OR scholar_number = $8)
         RETURNING *`,
        [b.currentClass, b.currentBatchId, b.contactPhone, b.localAddress, b.permanentAddress, b.status, orgId, scholarId]
      );
      if (res.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Scholar record not found' } }, 404);
      }
      return c.json({ success: true, data: res.rows[0] });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'UPDATE_SCHOLAR_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }
}
