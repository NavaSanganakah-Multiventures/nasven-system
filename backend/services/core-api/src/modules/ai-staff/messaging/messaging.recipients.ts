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
  /** What the pack acts on: a student id for attendance, an invoice id for fees. */
  entityId: string;
  name: string;
  parent: string;
  phone: string;
  className?: string;
  invoiceNumber?: string;
  amountRupees?: number;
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
    entityId: String(row.student_id),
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

/**
 * Overdue invoices with the guardian phone taken from the linked CRM contact
 * (`books_invoices.contact_id`, the mesh FK). An invoice without a linked
 * contact is still returned, with an empty phone, so the dispatcher can record
 * why nothing was sent.
 */
export const feeRecipients = async (orgId: string, limit = 200): Promise<PackRecipient[]> => {
  const res = await db.query(
    `SELECT i.id, i.invoice_number, i.customer_name, i.contact_id,
            (i.total_amount - i.paid_amount) AS balance,
            COALESCE(c.phone, '') AS phone,
            COALESCE(NULLIF(TRIM(COALESCE(c.first_name, '') || ' ' || COALESCE(c.last_name, '')), ''),
                     i.customer_name) AS parent
       FROM books_invoices i
       LEFT JOIN crm_contacts c ON c.id = i.contact_id AND c.org_id = i.org_id
      WHERE i.org_id = $1
        AND i.is_deleted = FALSE
        AND i.status IN ('ISSUED', 'PARTIALLY_PAID')
        AND (i.total_amount - i.paid_amount) > 0
      ORDER BY balance DESC
      LIMIT $2`,
    [orgId, limit]
  );

  return res.rows.map((row: any) => ({
    entityId: String(row.id),
    name: String(row.customer_name || 'Customer'),
    parent: String(row.parent || row.customer_name || 'Customer'),
    phone: String(row.phone || ''),
    invoiceNumber: String(row.invoice_number || ''),
    amountRupees: Number(row.balance || 0),
  }));
};
