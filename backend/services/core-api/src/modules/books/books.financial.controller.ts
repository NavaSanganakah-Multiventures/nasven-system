/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Books Module — Financial Statements Controller
 *
 * Every figure served here comes from books_journal_lines through the ledger
 * service. No report re-computes revenue from invoices.
 */

import { Context } from 'hono';
import {
  getBalanceSheet,
  getProfitAndLoss,
  getTrialBalance,
} from './books.financial-reports.service';
import { db } from '../../core/db/pool';

function orgIdOf(c: Context): string {
  return (c.get('orgId') as string) || (c.get('user') as any)?.orgId;
}

function fail(c: Context, err: any) {
  return c.json(
    { success: false, error: { code: 'REPORT_FAILED', message: String(err?.message || 'Report failed') } },
    500
  );
}

export class BooksFinancialController {
  public static async trialBalance(c: Context) {
    try {
      const data = await getTrialBalance(orgIdOf(c), c.req.query('from'), c.req.query('to'));
      return c.json({ success: true, data });
    } catch (err) {
      return fail(c, err);
    }
  }

  public static async profitAndLoss(c: Context) {
    try {
      const data = await getProfitAndLoss(orgIdOf(c), c.req.query('from'), c.req.query('to'));
      return c.json({ success: true, data });
    } catch (err) {
      return fail(c, err);
    }
  }

  public static async balanceSheet(c: Context) {
    try {
      const data = await getBalanceSheet(orgIdOf(c), c.req.query('as_of'));
      return c.json({ success: true, data });
    } catch (err) {
      return fail(c, err);
    }
  }

  /** Day book: every journal entry in the period, newest first. */
  public static async dayBook(c: Context) {
    try {
      const orgId = orgIdOf(c);
      const from = c.req.query('from') || new Date().toISOString().slice(0, 8) + '01';
      const to = c.req.query('to') || new Date().toISOString().slice(0, 10);

      const res = await db.query(
        `SELECT e.id, e.entry_no, e.entry_date, e.narration, e.source_module,
                COALESCE(SUM(l.debit), 0)::numeric AS total_amount,
                COUNT(l.id)::int AS line_count
           FROM books_journal_entries e
           LEFT JOIN books_journal_lines l ON l.entry_id = e.id
          WHERE e.org_id = $1 AND e.entry_date BETWEEN $2::date AND $3::date
          GROUP BY e.id, e.entry_no, e.entry_date, e.narration, e.source_module
          ORDER BY e.entry_date DESC, e.entry_no DESC
          LIMIT 300`,
        [orgId, from, to]
      );

      const entries = res.rows.map((row: any) => ({
        id: row.id,
        entryNo: row.entry_no,
        entryDate: String(row.entry_date).slice(0, 10),
        narration: row.narration,
        sourceModule: row.source_module,
        totalAmount: Number(row.total_amount || 0),
        lineCount: Number(row.line_count || 0),
      }));

      return c.json({ success: true, data: { period: { from, to }, total: entries.length, entries } });
    } catch (err) {
      return fail(c, err);
    }
  }
}
