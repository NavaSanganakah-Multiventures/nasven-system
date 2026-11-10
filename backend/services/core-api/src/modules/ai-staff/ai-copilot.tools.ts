/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * AI Copilot Tools Executor — Sub-250 lines (Rule 12 compliant)
 * Direct safe query & action layer for conversational AI agents.
 */

import { db } from '../../core/db/pool';
import { localDateString } from '../../core/time/org-clock';

/**
 * The only statuses that mean "money is still owed". The schema defines
 * DRAFT | ISSUED | PARTIALLY_PAID | PAID | CANCELLED — anything else silently
 * returns zero rows, which is how this list was wrong once already.
 */
export const OVERDUE_INVOICE_STATUSES = ['ISSUED', 'PARTIALLY_PAID'] as const;

/** Rows the chat card shows. Totals always come from a separate aggregate. */
export const OVERDUE_INVOICE_PAGE_SIZE = 10;
export const ABSENTEE_PAGE_SIZE = 15;

export interface CopilotToolResult {
  tool: string;
  success: boolean;
  data: any;
  summary: string;
  uiCardType?: 'invoices' | 'absentees' | 'tickets' | 'deals' | 'policy';
}

export class CopilotTools {
  public static async getOverdueInvoices(orgId: string): Promise<CopilotToolResult> {
    const statusPlaceholders = OVERDUE_INVOICE_STATUSES.map((_, i) => `$${i + 2}`).join(', ');
    const params = [orgId, ...OVERDUE_INVOICE_STATUSES];

    // The card is paged; the headline number is the org-wide truth. Summing the
    // page made the copilot under-report dues as soon as an org had >10 invoices.
    const [listRes, totalsRes] = await Promise.all([
      db.query(
        `SELECT id, invoice_number, customer_name, total_amount, paid_amount,
                (total_amount - paid_amount) AS balance, due_date
         FROM books_invoices
         WHERE org_id = $1
           AND is_deleted = FALSE
           AND status IN (${statusPlaceholders})
           AND (total_amount - paid_amount) > 0
         ORDER BY due_date ASC NULLS LAST LIMIT ${OVERDUE_INVOICE_PAGE_SIZE}`,
        params
      ),
      db.query(
        `SELECT COUNT(*)::int AS invoice_count,
                COALESCE(SUM(total_amount - paid_amount), 0) AS balance_total
         FROM books_invoices
         WHERE org_id = $1
           AND is_deleted = FALSE
           AND status IN (${statusPlaceholders})
           AND (total_amount - paid_amount) > 0`,
        params
      ),
    ]);

    const invoices = listRes.rows;
    const invoiceCount = Number(totalsRes.rows[0]?.invoice_count || 0);
    const totalBalance = Number(totalsRes.rows[0]?.balance_total || 0);

    return {
      tool: 'books.list_overdue_invoices',
      success: true,
      data: invoices,
      summary: invoiceCount > 0
        ? `Kul ${invoiceCount} overdue invoices, kul bakaya ₹${totalBalance.toLocaleString('en-IN')}.` +
          (invoiceCount > invoices.length ? ` Sabse purane ${invoices.length} niche diye gaye hain.` : '')
        : 'Abhi koi overdue invoice nahi hai. Sabhi hisab barabar hain.',
      uiCardType: 'invoices',
    };
  }

  public static async getTodayAbsentees(orgId: string): Promise<CopilotToolResult> {
    // "Aaj" means today in the tenant's timezone. toISOString() is UTC, which
    // reports yesterday's attendance between 00:00 and 05:30 IST.
    const today = localDateString(new Date());
    const res = await db.query(
      `SELECT da.student_id, da.remarks, da.attendance_date,
              COALESCE(sr.first_name, u.full_name, 'Student') AS first_name,
              COALESCE(sr.last_name, '') AS last_name,
              COALESCE(sr.current_class, b.grade_level, 'Standard') AS current_class,
              COALESCE(sr.contact_phone, u.phone, 'N/A') AS contact_phone,
              COALESCE(sr.father_name, 'Guardian') AS father_name
       FROM lms_daily_attendance da
       LEFT JOIN lms_scholar_register sr 
         ON (da.student_id = sr.scholar_id OR da.student_id = sr.student_id OR da.student_id = sr.scholar_number)
        AND sr.org_id = $1::text
       LEFT JOIN users u ON da.student_id = u.id::text
       LEFT JOIN lms_batches b ON da.batch_id = b.batch_id
       WHERE da.org_id = $1::text AND da.attendance_date = $2 AND da.status = 'ABSENT'
       ORDER BY current_class, first_name LIMIT ${ABSENTEE_PAGE_SIZE}`,
      [orgId, today]
    );

    const absentees = res.rows.map((row: any) => ({
      name: `${row.first_name} ${row.last_name || ''}`.trim(),
      class: row.current_class,
      phone: row.contact_phone,
      parent: row.father_name,
      remarks: row.remarks,
    }));

    return {
      tool: 'lms.list_absentees',
      success: true,
      data: absentees,
      summary: absentees.length > 0
        ? `Aaj (${today}) kul ${absentees.length} vidyarthi anupasthit (absent) darj hain.` +
          (absentees.length === ABSENTEE_PAGE_SIZE ? ` Pehle ${ABSENTEE_PAGE_SIZE} dikhaye gaye hain.` : '')
        : 'Aaj sabhi vidyarthi upasthit (present) hain ya attendance abhi li ja rahi hai.',
      uiCardType: 'absentees',
    };
  }

  public static async getOpenTickets(orgId: string): Promise<CopilotToolResult> {
    const res = await db.query(
      `SELECT t.id, t.subject, t.priority, t.status, t.sla_due_at, t.created_at,
              TRIM(CONCAT(c.first_name, ' ', COALESCE(c.last_name, ''))) AS customer_name
       FROM desk_tickets t
       LEFT JOIN crm_contacts c ON t.contact_id = c.id
       WHERE t.org_id = $1 AND t.status IN ('OPEN', 'IN_PROGRESS')
       ORDER BY t.priority = 'URGENT' DESC, t.created_at DESC LIMIT 10`,
      [orgId]
    );

    const tickets = res.rows;
    return {
      tool: 'desk.list_tickets',
      success: true,
      data: tickets,
      summary: tickets.length > 0
        ? `Kul ${tickets.length} open support tickets hain jin par karyavahi apekshit hai.`
        : 'Abhi koi open support ticket nahi hai.',
      uiCardType: 'tickets',
    };
  }

  public static async getDealsPipeline(orgId: string): Promise<CopilotToolResult> {
    const res = await db.query(
      `SELECT d.id, d.title, d.amount, d.pipeline_stage, d.expected_close_date,
              TRIM(CONCAT(c.first_name, ' ', COALESCE(c.last_name, ''))) AS contact_name
       FROM crm_deals d
       LEFT JOIN crm_contacts c ON d.contact_id = c.id
       WHERE d.org_id = $1 AND d.pipeline_stage NOT IN ('WON', 'LOST')
       ORDER BY d.amount DESC LIMIT 10`,
      [orgId]
    );

    const deals = res.rows;
    const totalPipeline = deals.reduce((sum, d) => sum + Number(d.amount || 0), 0);
    return {
      tool: 'crm.pipeline_summary',
      success: true,
      data: deals,
      summary: `Active pipeline me ${deals.length} deals hain, kul mulyankan ₹${totalPipeline.toLocaleString('en-IN')} hai.`,
      uiCardType: 'deals',
    };
  }
}
