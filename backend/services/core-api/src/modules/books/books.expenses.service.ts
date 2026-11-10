/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Books Module — Expenses
 *
 * A purchase bill is for goods and services you buy to sell. An expense is
 * everything else the business spends: rent, salary, travel, chai-paani.
 * Both must reach the ledger, otherwise the P&L is a work of fiction.
 */

import { db } from '../../core/db/pool';
import { round2 } from './books.gst';
import { ACCOUNT_CODES, postEntry, withTransaction } from './books.ledger.service';
import { listAccounts } from './books.accounts.service';

export interface ExpenseInput {
  expenseDate?: string;
  category: string;
  accountCode?: string;
  vendorName?: string;
  amount: number;
  gstAmount?: number;
  isItcClaimable?: boolean;
  paymentMode?: string;
  receiptUrl?: string;
}

export interface ExpenseRow {
  id: string;
  expense_date: string;
  category: string;
  vendor_name: string | null;
  amount: string | number;
  gst_amount: string | number;
  is_itc_claimable: boolean;
  payment_mode: string | null;
  journal_entry_id: string | null;
}

const CATEGORY_ACCOUNT: Record<string, string> = {
  RENT: '5200',
  SALARY: '5100',
  PROFESSIONAL_FEES: '5300',
  TRAVEL: '5900',
  OFFICE: '5900',
  MARKETING: '5900',
  UTILITIES: '5900',
  OTHER: '5900',
};

export async function createExpense(orgId: string, input: ExpenseInput): Promise<ExpenseRow> {
  const amount = round2(Number(input.amount));
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('EXPENSE_INVALID: amount must be greater than zero');
  }
  const gst = round2(Number(input.gstAmount || 0));
  if (gst < 0) throw new Error('EXPENSE_INVALID: GST amount cannot be negative');
  if (gst > amount) throw new Error('EXPENSE_INVALID: GST cannot exceed the amount');

  const category = String(input.category || 'OTHER').toUpperCase();
  const accountCode = input.accountCode || CATEGORY_ACCOUNT[category] || ACCOUNT_CODES.COGS;
  const expenseDate = input.expenseDate || new Date().toISOString().slice(0, 10);
  const isCash = String(input.paymentMode || '').toUpperCase() === 'CASH';

  // Make sure the chart of accounts exists before posting against a code.
  await listAccounts(orgId);

  return withTransaction(async (q) => {
    const netExpense = round2(amount - gst);

    const res = await q(
      `INSERT INTO books_expenses
         (org_id, expense_date, category, vendor_name, amount, gst_amount,
          is_itc_claimable, payment_mode, receipt_url)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       RETURNING *`,
      [
        orgId,
        expenseDate,
        category,
        input.vendorName?.trim() || null,
        netExpense,
        gst,
        Boolean(input.isItcClaimable),
        input.paymentMode || 'BANK',
        input.receiptUrl || null,
      ]
    );
    const expense = res.rows[0];

    const lines = [
      {
        accountCode,
        debit: netExpense,
        note: `${category} expense`,
      },
      {
        accountCode: isCash ? ACCOUNT_CODES.CASH : ACCOUNT_CODES.BANK,
        credit: amount,
        note: 'Paid',
      },
    ];
    if (gst > 0) {
      lines.push({
        accountCode: input.isItcClaimable ? ACCOUNT_CODES.INPUT_GST : accountCode,
        debit: gst,
        note: input.isItcClaimable ? 'Input tax credit on expense' : 'GST not claimable',
      } as (typeof lines)[number]);
    }

    const entry = await postEntry(q, orgId, {
      date: expenseDate,
      narration: `${category} expense${input.vendorName ? ` — ${input.vendorName}` : ''}`,
      sourceModule: 'EXPENSE',
      sourceRefId: expense.id,
      lines,
    });

    await q(
      `UPDATE books_expenses SET journal_entry_id = $1 WHERE org_id = $2 AND id = $3`,
      [entry.id, orgId, expense.id]
    );

    return { ...expense, journal_entry_id: entry.id } as ExpenseRow;
  });
}

export async function listExpenses(
  orgId: string,
  filters: { from?: string; to?: string; category?: string } = {}
): Promise<ExpenseRow[]> {
  const params: any[] = [orgId];
  let sql = `SELECT * FROM books_expenses WHERE org_id = $1 AND is_deleted = FALSE`;
  if (filters.category) {
    params.push(filters.category.toUpperCase());
    sql += ` AND category = $${params.length}`;
  }
  if (filters.from) {
    params.push(filters.from);
    sql += ` AND expense_date >= $${params.length}::date`;
  }
  if (filters.to) {
    params.push(filters.to);
    sql += ` AND expense_date <= $${params.length}::date`;
  }
  sql += ` ORDER BY expense_date DESC, created_at DESC LIMIT 300`;
  const res = await db.query(sql, params);
  return res.rows as ExpenseRow[];
}

/** Category totals for a period — what the expense screen shows as a breakdown. */
export async function getExpenseBreakdown(orgId: string, from: string, to: string) {
  const res = await db.query(
    `SELECT category,
            COUNT(*)::int AS entries,
            COALESCE(SUM(amount), 0)::numeric AS net_amount,
            COALESCE(SUM(gst_amount), 0)::numeric AS gst_amount,
            COALESCE(SUM(amount + gst_amount), 0)::numeric AS gross_amount
       FROM books_expenses
      WHERE org_id = $1 AND is_deleted = FALSE AND expense_date BETWEEN $2::date AND $3::date
      GROUP BY category
      ORDER BY gross_amount DESC`,
    [orgId, from, to]
  );
  return res.rows.map((row: any) => ({
    category: row.category,
    entries: Number(row.entries || 0),
    netAmount: round2(Number(row.net_amount || 0)),
    gstAmount: round2(Number(row.gst_amount || 0)),
    grossAmount: round2(Number(row.gross_amount || 0)),
  }));
}
