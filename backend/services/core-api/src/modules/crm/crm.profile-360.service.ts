/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * CRM 360-Degree Profile Service — Sovereign Cross-Module Mesh (Rule 09)
 * Merges CRM, LMS, Books, and Desk into a zero-latency, zero-copy unified customer/student profile.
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
  };
  books: {
    invoices: any[];
  };
  lms: {
    enrollments: any[];
  };
  desk: {
    tickets: any[];
  };
  crm: {
    deals: any[];
  };
}

export class CrmProfile360Service {
  /**
   * Fetches unified 360-degree data across CRM, Books, LMS, and Desk for a contact.
   */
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
    const name = [contact.first_name, contact.last_name].filter(Boolean).join(' ') || '';

    // Run parallel non-blocking relational queries
    const [invoicesRes, dealsRes, ticketsRes, lmsRes] = await Promise.all([
      // 1. Books Invoices
      email
        ? db.query(
            `SELECT id, invoice_number, total_amount, paid_amount, status, due_date, source_module, created_at
             FROM books_invoices
             WHERE org_id = $1 AND (customer_email = $2 OR customer_name = $3)
             ORDER BY created_at DESC LIMIT 10`,
            [orgId, email, name]
          )
        : db.query(
            `SELECT id, invoice_number, total_amount, paid_amount, status, due_date, source_module, created_at
             FROM books_invoices
             WHERE org_id = $1 AND customer_name = $2
             ORDER BY created_at DESC LIMIT 10`,
            [orgId, name]
          ),

      // 2. CRM Deals
      db.query(
        `SELECT id, title, amount, pipeline_stage AS stage, expected_close_date, created_at
         FROM crm_deals
         WHERE org_id = $1 AND contact_id = $2
         ORDER BY created_at DESC`,
        [orgId, contactId]
      ),

      // 3. Desk Tickets
      email
        ? db.query(
            `SELECT t.id, t.subject, t.status, t.priority, t.created_at
             FROM desk_tickets t
             LEFT JOIN users u ON t.creator_id = u.id
             WHERE t.org_id = $1 AND (u.email = $2 OR t.description ILIKE $3)
             ORDER BY t.created_at DESC LIMIT 10`,
            [orgId, email, `%${email}%`]
          )
        : Promise.resolve({ rows: [] }),

      // 4. LMS Enrollments
      email
        ? db.query(
            `SELECT b.batch_id, b.name AS batch_name, b.grade_level,
                    bs.is_active, bs.enrolled_date
             FROM users u
             JOIN lms_batch_students bs ON bs.student_id = u.id::text
             JOIN lms_batches b ON b.batch_id = bs.batch_id
             WHERE b.org_id = $1::text AND u.email = $2
             ORDER BY bs.created_at DESC`,
            [orgId, email]
          )
        : Promise.resolve({ rows: [] }),
    ]);

    const invoices = invoicesRes.rows;
    const deals = dealsRes.rows;
    const tickets = ticketsRes.rows;
    const enrollments = lmsRes.rows;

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
      },
      books: { invoices },
      lms: { enrollments },
      desk: { tickets },
      crm: { deals },
    };
  }
}
