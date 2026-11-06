/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Books Module — Reports & Customer Ledger Analytics Service
 */

import { db } from '../../core/db/pool';
import type { CustomerLedgerSummary, GstReportSummary } from './books.types';

export class BooksReportsService {
  public static async getCustomerLedger(
    orgId: string
  ): Promise<{ total: number; customers: CustomerLedgerSummary[] }> {
    const res = await db.query(
      `SELECT
         customer_name,
         MAX(customer_gstin) AS customer_gstin,
         MAX(customer_email) AS customer_email,
         MAX(customer_phone) AS customer_phone,
         COUNT(id)::int AS invoices_count,
         COALESCE(SUM(total_amount + tax_amount), 0)::numeric AS total_billed,
         COALESCE(SUM(paid_amount), 0)::numeric AS total_paid,
         COALESCE(SUM((total_amount + tax_amount) - paid_amount), 0)::numeric AS outstanding_balance
       FROM books_invoices
       WHERE org_id = $1 AND is_deleted = FALSE
       GROUP BY customer_name
       ORDER BY outstanding_balance DESC, customer_name ASC`,
      [orgId]
    );

    const customers: CustomerLedgerSummary[] = res.rows.map((row) => ({
      customerName: row.customer_name,
      customerGstin: row.customer_gstin || null,
      customerEmail: row.customer_email || null,
      customerPhone: row.customer_phone || null,
      invoicesCount: Number(row.invoices_count || 0),
      totalBilled: Number(row.total_billed || 0),
      totalPaid: Number(row.total_paid || 0),
      outstandingBalance: Math.max(0, Number(row.outstanding_balance || 0)),
    }));

    return { total: customers.length, customers };
  }

  public static async getGstReport(
    orgId: string,
    period?: string
  ): Promise<GstReportSummary> {
    const targetPeriod = period || new Date().toISOString().slice(0, 7); // 'YYYY-MM'

    const res = await db.query(
      `SELECT
         COUNT(id)::int AS total_invoices,
         COALESCE(SUM(subtotal_amount), 0)::numeric AS taxable_turnover,
         COALESCE(SUM(tax_amount), 0)::numeric AS total_tax
       FROM books_invoices
       WHERE org_id = $1
         AND is_deleted = FALSE
         AND status != 'CANCELLED'
         AND to_char(created_at, 'YYYY-MM') = $2`,
      [orgId, targetPeriod]
    );

    const row = res.rows[0] || {};
    const taxable = Number(row.taxable_turnover || 0);
    const tax = Number(row.total_tax || 0);
    const halfTax = Number((tax / 2).toFixed(2));

    return {
      period: targetPeriod,
      totalInvoices: Number(row.total_invoices || 0),
      taxableTurnover: taxable,
      totalCgst: halfTax,
      totalSgst: halfTax,
      totalIgst: 0,
      totalTax: tax,
      grossTurnover: Number((taxable + tax).toFixed(2)),
    };
  }
}

