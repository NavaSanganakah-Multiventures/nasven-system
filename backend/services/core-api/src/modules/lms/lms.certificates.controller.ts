/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * School Management ERP: Transfer Certificate (TC) & Certificates Engine
 * Anti-Fraud Cryptographic Verification & Statutory Compliance
 */

import { Context } from 'hono';
import { db } from '../../core/db/pool';
import { CryptoEngine } from '../../core/security/crypto';

export class LmsCertificatesController {
  public static async issueTransferCertificate(c: Context) {
    const user = c.get('user');
    const orgId = c.get('orgId') || user?.orgId;
    const b = await c.req.json();

    if (!b.scholarId || !b.reasonForLeaving) {
      return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'scholarId and reasonForLeaving required' } }, 400);
    }
    if (b.isDuesCleared === false) {
      return c.json({ success: false, error: { code: 'DUES_PENDING', message: 'Cannot issue TC while fee or library dues are pending' } }, 400);
    }

    try {
      // 1. Fetch Scholar
      const sRes = await db.query(
        'SELECT * FROM lms_scholar_register WHERE org_id = $1 AND (scholar_id = $2 OR scholar_number = $2)',
        [orgId, b.scholarId]
      );
      if (sRes.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Scholar record not found' } }, 404);
      }
      const scholar = sRes.rows[0];

      // 2. Generate TC Number & Verification Hash
      const year = new Date().getFullYear();
      let tcNum = b.tcNumber;
      if (!tcNum) {
        const countRes = await db.query('SELECT COUNT(*) FROM lms_transfer_certificates WHERE org_id = $1', [orgId]);
        const seq = String(Number(countRes.rows[0].count) + 1).padStart(4, '0');
        tcNum = `TC/${year}/${seq}`;
      }

      const tcId = `tc_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      const issueDate = b.issueDate || new Date().toISOString().split('T')[0];
      const verHash = CryptoEngine.sha256(`${orgId}:${tcNum}:${scholar.scholar_number}:${issueDate}`);

      // 3. Insert TC
      const tcRes = await db.query(
        `INSERT INTO lms_transfer_certificates (
           tc_id, org_id, scholar_id, tc_number, book_number, application_date,
           issue_date, date_of_leaving, reason_for_leaving, last_class_studied,
           last_exam_status, is_dues_cleared, total_working_days, total_present_days,
           conduct_and_character, general_remarks, status, verification_hash, issued_by_user_id
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19)
         RETURNING *`,
        [
          tcId, orgId, scholar.scholar_id, tcNum, b.bookNumber || '01',
          b.applicationDate || issueDate, issueDate, b.dateOfLeaving || issueDate,
          b.reasonForLeaving, b.lastClassStudied || scholar.current_class,
          (b.lastExamStatus || 'PASSED').toUpperCase(), true,
          Number(b.totalWorkingDays || 220), Number(b.totalPresentDays || 205),
          b.conductAndCharacter || 'Good', b.generalRemarks || null, 'ISSUED',
          verHash, user?.userId || null
        ]
      );

      // 4. Update Scholar Register to TC_ISSUED
      await db.query("UPDATE lms_scholar_register SET status = 'TC_ISSUED', updated_at = CURRENT_TIMESTAMP WHERE scholar_id = $1", [scholar.scholar_id]);

      // 5. Deactivate from batch
      if (scholar.student_id) {
        await db.query("UPDATE lms_batch_students SET is_active = FALSE WHERE student_id = $1", [scholar.student_id]);
      }

      const row = tcRes.rows[0];
      return c.json({
        success: true,
        message: 'Transfer Certificate generated and recorded successfully',
        data: {
          ...row,
          id: tcId,
          tcId,
          verificationUrl: `https://api.nasven.com/api/v1/lms/school/tc/verify/${encodeURIComponent(tcNum)}`,
        },
      }, 201);
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'TC_ISSUANCE_FAILED', message: err.message } }, 500);
    }
  }

  public static async getTransferCertificate(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const tcId = c.req.param('tc_id');

    try {
      const res = await db.query(
        `SELECT tc.*, s.first_name, s.last_name, s.father_name, s.mother_name, s.date_of_birth, s.dob_in_words, s.scholar_number, s.udise_pen_number
         FROM lms_transfer_certificates tc
         JOIN lms_scholar_register s ON tc.scholar_id = s.scholar_id
         WHERE tc.org_id = $1 AND (tc.tc_id = $2 OR tc.tc_number = $2)`,
        [orgId, tcId]
      );
      if (res.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Transfer certificate not found' } }, 404);
      }
      return c.json({ success: true, data: res.rows[0] });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'GET_TC_FAILED', message: err.message } }, 500);
    }
  }

  // Public Verification (No Auth Required)
  public static async verifyTransferCertificate(c: Context) {
    const tcNum = c.req.param('tc_number');

    try {
      const res = await db.query(
        `SELECT tc.tc_number, tc.issue_date, tc.date_of_leaving, tc.status, tc.last_class_studied, tc.verification_hash,
                s.first_name, s.last_name, s.father_name, s.date_of_birth, s.scholar_number,
                o.name AS school_name, o.slug AS school_slug
         FROM lms_transfer_certificates tc
         JOIN lms_scholar_register s ON tc.scholar_id = s.scholar_id
         JOIN organizations o ON tc.org_id::text = o.id::text
         WHERE tc.tc_number = $1 OR tc.verification_hash = $1`,
        [tcNum]
      );
      if (res.rows.length === 0) {
        return c.json({ success: false, valid: false, message: 'Transfer certificate not found in official registry' }, 404);
      }
      if (res.rows.length > 1) {
        return c.json({
          success: false,
          valid: false,
          ambiguous: true,
          message: 'Multiple transfer certificates share this number across different institutions. Please verify using the cryptographic hash or scan the QR code.',
        }, 409);
      }
      return c.json({ success: true, valid: true, data: res.rows[0] });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'VERIFICATION_FAILED', message: err.message } }, 500);
    }
  }

  // Issue Bonafide / Character Certificate
  public static async issueCertificate(c: Context) {
    const user = c.get('user');
    const orgId = c.get('orgId') || user?.orgId;
    const b = await c.req.json();

    if (!b.scholarId || !b.certificateType) {
      return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'scholarId and certificateType required' } }, 400);
    }

    try {
      const sRes = await db.query('SELECT * FROM lms_scholar_register WHERE org_id = $1 AND (scholar_id = $2 OR scholar_number = $2)', [orgId, b.scholarId]);
      if (sRes.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Scholar record not found' } }, 404);
      }
      const scholar = sRes.rows[0];

      const certId = `cert_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      const certNum = b.certificateNumber || `CERT/${b.certificateType.toUpperCase()}/${Date.now().toString().slice(-6)}`;
      const issueDate = b.issueDate || new Date().toISOString().split('T')[0];
      const verHash = CryptoEngine.sha256(`${orgId}:${certNum}:${scholar.scholar_number}:${issueDate}`);

      const res = await db.query(
        `INSERT INTO lms_student_certificates (certificate_id, org_id, scholar_id, certificate_type, certificate_number, issue_date, purpose, verification_hash, issued_by_user_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *`,
        [certId, orgId, scholar.scholar_id, b.certificateType.toUpperCase(), certNum, issueDate, b.purpose || null, verHash, user?.userId || null]
      );
      return c.json({ success: true, data: { ...res.rows[0], id: certId, certificateId: certId } }, 201);
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'CERTIFICATE_ISSUANCE_FAILED', message: err.message } }, 500);
    }
  }

  public static async listCertificates(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const scholarId = c.req.query('scholar_id');

    try {
      let query = 'SELECT * FROM lms_student_certificates WHERE org_id = $1';
      const params: any[] = [orgId];
      if (scholarId) {
        params.push(scholarId);
        query += ` AND scholar_id = $${params.length}`;
      }
      query += ' ORDER BY issue_date DESC';
      const res = await db.query(query, params);
      return c.json({ success: true, data: { total: res.rows.length, certificates: res.rows } });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'LIST_CERTIFICATES_FAILED', message: err.message } }, 500);
    }
  }
}
