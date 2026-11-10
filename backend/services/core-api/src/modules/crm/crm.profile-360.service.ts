/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * CRM 360-Degree Profile Service — Sovereign Cross-Module Mesh (Rule 09)
 * Merges CRM, LMS, Books, Desk, and Telephony into a zero-latency unified profile.
 * Rule 12 compliant: Sub-250 lines modular service.
 */

import { db } from '../../core/db/pool';

export interface Profile360Result {
  contact: any;
  metrics: {
    totalBilled: number;
    totalPaid: number;
    outstandingBalance: number;
    openTicketsCount: number;
    activeCoursesCount: number;
    dealsCount: number;
    communicationsCount: number;
  };
  books: { invoices: any[] };
  lms: { enrollments: any[] };
  desk: { tickets: any[] };
  crm: { deals: any[] };
  comms: { logs: any[] };
}

export class CrmProfile360Service {
  public static async getProfile360(
    orgId: string,
    contactId: string
  ): Promise<Profile360Result> {
    const contactRes = await db.query(
      `SELECT * FROM crm_contacts WHERE org_id = $1 AND id = $2`,
      [orgId, contactId]
    );

    if (contactRes.rows.length === 0) {
      throw new Error('Contact not found');
    }
    const contact = contactRes.rows[0];
    const email = contact.email;
    const phone = contact.phone;
    const name = [contact.first_name, contact.last_name].filter(Boolean).join(' ') || '';

    // Run parallel non-blocking relational queries
    const [invoicesRes, dealsRes, ticketsRes, lmsRes, commsRes] = await Promise.all([
      // 1. Books Invoices
      db.query(
        `SELECT id, invoice_number, total_amount, paid_amount, status, due_date, source_module, created_at
         FROM books_invoices
         WHERE org_id = $1 AND (
           contact_id = $2
           OR ($3::text IS NOT NULL AND customer_email IS NOT NULL AND LOWER(customer_email) = LOWER($3))
           OR ($4::text IS NOT NULL AND customer_phone IS NOT NULL AND customer_phone = $4)
           OR customer_name = $5
         )
         ORDER BY created_at DESC LIMIT 20`,
        [orgId, contactId, email || null, phone || null, name]
      ),

      // 2. CRM Deals
      db.query(
        `SELECT id, title, amount, pipeline_stage AS stage, expected_close_date, created_at
         FROM crm_deals
         WHERE org_id = $1 AND contact_id = $2
         ORDER BY created_at DESC`,
        [orgId, contactId]
      ),

      // 3. Desk Tickets (Direct contact_id with fallback to email)
      db.query(
        `SELECT t.id, t.subject, t.status, t.priority, t.created_at
         FROM desk_tickets t
         LEFT JOIN users u ON t.creator_id = u.id
         WHERE t.org_id = $1 AND (
           t.contact_id = $2
           OR ($3::text IS NOT NULL AND u.email IS NOT NULL AND LOWER(u.email) = LOWER($3))
         )
         ORDER BY t.created_at DESC LIMIT 10`,
        [orgId, contactId, email || null]
      ),

      // 4. LMS Enrollments (Direct contact_id with fallback to email/phone)
      db.query(
        `SELECT b.batch_id, b.name AS batch_name, b.grade_level,
                bs.is_active, bs.enrolled_date
         FROM lms_batch_students bs
         JOIN lms_batches b ON b.batch_id = bs.batch_id
         LEFT JOIN users u ON bs.student_id = u.id::text
         WHERE b.org_id = $1::text AND (
           bs.contact_id = $2
           OR ($3::text IS NOT NULL AND u.email IS NOT NULL AND LOWER(u.email) = LOWER($3))
           OR ($4::text IS NOT NULL AND bs.guardian_phone = $4)
         )
         ORDER BY bs.created_at DESC LIMIT 25`,
        [orgId, contactId, email || null, phone || null]
      ),

      // 5. Communications & Voice Call Recordings
      //    recipient/sender filters are served by idx_ext_logs_org_recipient and
      //    idx_ext_logs_org_sender (migration 0039).
      db.query(
        `SELECT id, channel, direction, recipient, sender, status,
                duration_seconds, recording_url, payload_summary, created_at
         FROM extension_activity_logs
         WHERE org_id = $1 AND (
           contact_id = $2
           OR ($3::text IS NOT NULL AND recipient = $3)
           OR ($3::text IS NOT NULL AND sender = $3)
         )
         ORDER BY created_at DESC LIMIT 25`,
        [orgId, contactId, phone || null]
      ),
    ]);

    const invoices = invoicesRes.rows;
    const deals = dealsRes.rows;
    const tickets = ticketsRes.rows;
    const enrollments = lmsRes.rows;
    const commsLogs = commsRes.rows;

    const totalBilled = invoices.reduce(
      (sum, inv) => sum + Number(inv.total_amount || 0),
      0
    );
    const totalPaid = invoices.reduce(
      (sum, inv) => sum + Number(inv.paid_amount || 0),
      0
    );
    const outstandingBalance = Math.max(0, totalBilled - totalPaid);
    const openTicketsCount = tickets.filter(
      (t) => t.status !== 'RESOLVED' && t.status !== 'CLOSED'
    ).length;

    return {
      contact,
      metrics: {
        totalBilled,
        totalPaid,
        outstandingBalance,
        openTicketsCount,
        activeCoursesCount: enrollments.length,
        dealsCount: deals.length,
        communicationsCount: commsLogs.length,
      },
      books: { invoices },
      lms: { enrollments },
      desk: { tickets },
      crm: { deals },
      comms: { logs: commsLogs },
    };
  }
}
