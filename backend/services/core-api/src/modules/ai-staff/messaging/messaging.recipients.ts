/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * AI Staff — recipient resolution for outbound packs
 *
 * Every query is org-scoped and bounded: a pack never fans out to an unbounded
 * list, and a parent without a phone number is returned so the dispatcher can
 * record why nothing was sent.
 */

import { db } from '../../../core/db/pool';
import { localDateString } from '../../../core/time/org-clock';

export interface PackRecipient {
  studentId: string;
  name: string;
  parent: string;
  phone: string;
  className?: string;
}

/** Today's absentees with their guardian's phone, from the school register. */
export const absenceRecipients = async (orgId: string, limit = 200): Promise<PackRecipient[]> => {
  const today = localDateString(new Date());
  const res = await db.query(
    `SELECT da.student_id,
            COALESCE(sr.first_name, 'Vidyarthi') AS first_name,
            COALESCE(sr.last_name, '') AS last_name,
            COALESCE(sr.father_name, 'Abhibhavak') AS parent,
            COALESCE(sr.contact_phone, '') AS phone,
            COALESCE(sr.current_class, '') AS class_name
       FROM lms_daily_attendance da
       LEFT JOIN lms_scholar_register sr
         ON (da.student_id = sr.scholar_id
             OR da.student_id = sr.student_id
             OR da.student_id = sr.scholar_number)
        AND sr.org_id = $1::text
      WHERE da.org_id = $1::text
        AND da.attendance_date = $2
        AND da.status = 'ABSENT'
      ORDER BY class_name, first_name
      LIMIT $3`,
    [orgId, today, limit]
  );

  return res.rows.map((row: any) => ({
    studentId: String(row.student_id),
    name: `${row.first_name} ${row.last_name || ''}`.trim(),
    parent: String(row.parent || 'Abhibhavak'),
    phone: String(row.phone || ''),
    className: row.class_name ? String(row.class_name) : undefined,
  }));
};

/** School name for the message signature; falls back to the brand. */
export const organisationName = async (orgId: string): Promise<string> => {
  const res = await db.query(`SELECT name FROM organizations WHERE id = $1 LIMIT 1`, [orgId]);
  return String(res.rows[0]?.name || 'NASVEN');
};
