/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Books Module — Financial Statements (read straight from the ledger)
 *
 * These reports never read books_invoices. They read books_journal_lines.
 * That is deliberate: if the ledger is right, every statement is right, and
 * there is exactly one source of truth to defend in an audit.
 */

import { db } from '../../core/db/pool';
import { round2 } from './books.gst';

export interface StatementPeriod {
  from: string;
  to: string;
}

export interface TrialBalanceRow {
  code: string;
  name: string;
  accountType: string;
  accountGroup: string | null;
  totalDebit: number;
  totalCredit: number;
  balance: number;
  balanceSide: 'DR' | 'CR';
}

export interface TrialBalance {
  period: StatementPeriod;
  rows: TrialBalanceRow[];
  totalDebit: number;
  totalCredit: number;
  isBalanced: boolean;
}

export interface StatementLine {
  code: string;
  name: string;
  group: string | null;
  amount: number;
}

export interface ProfitAndLoss {
  period: StatementPeriod;
  income: StatementLine[];
  expenses: StatementLine[];
  totalIncome: number;
  totalExpenses: number;
  netProfit: number;
}

export interface BalanceSheet {
  asOf: string;
  assets: StatementLine[];
  liabilities: StatementLine[];
  equity: StatementLine[];
  totalAssets: number;
  totalLiabilities: number;
  totalEquity: number;
  retainedEarnings: number;
  isBalanced: boolean;
}

function defaultPeriod(): StatementPeriod {
  const now = new Date();
  const from = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
  return { from, to: now.toISOString().slice(0, 10) };
}

function resolvePeriod(from?: string, to?: string): StatementPeriod {
  const fallback = defaultPeriod();
  return {
    from: normalise(from) || fallback.from,
    to: normalise(to) || fallback.to,
  };
}

function normalise(value?: string): string | null {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 10);
}

interface RawBalanceRow {
  code: string;
  name: string;
  account_type: string;
  account_group: string | null;
  total_debit: string | number;
  total_credit: string | number;
}

async function loadBalances(
  orgId: string,
  from: string,
  to: string
): Promise<RawBalanceRow[]> {
  const res = await db.query(
    `SELECT a.code,
            a.name,
            a.account_type,
            a.account_group,
            COALESCE(SUM(l.debit), 0)  AS total_debit,
            COALESCE(SUM(l.credit), 0) AS total_credit
       FROM books_accounts a
       LEFT JOIN books_journal_lines l
              ON l.account_id = a.id AND l.org_id = a.org_id
       LEFT JOIN books_journal_entries e
              ON e.id = l.entry_id AND e.entry_date BETWEEN $2::date AND $3::date
      WHERE a.org_id = $1 AND a.is_active = TRUE
      GROUP BY a.code, a.name, a.account_type, a.account_group
      ORDER BY a.code ASC`,
    [orgId, from, to]
  );
  return res.rows as RawBalanceRow[];
}

function debitNormal(type: string): boolean {
  return type === 'ASSET' || type === 'EXPENSE';
}

export async function getTrialBalance(
  orgId: string,
  from?: string,
  to?: string
): Promise<TrialBalance> {
  const period = resolvePeriod(from, to);
  const raw = await loadBalances(orgId, period.from, period.to);

  const rows: TrialBalanceRow[] = raw.map((row) => {
    const debit = round2(Number(row.total_debit || 0));
    const credit = round2(Number(row.total_credit || 0));
    const signed = debitNormal(row.account_type) ? debit - credit : credit - debit;
    return {
      code: row.code,
      name: row.name,
      accountType: row.account_type,
      accountGroup: row.account_group,
      totalDebit: debit,
      totalCredit: credit,
      balance: Math.abs(round2(signed)),
      balanceSide: signed >= 0 ? (debitNormal(row.account_type) ? 'DR' : 'CR') : (debitNormal(row.account_type) ? 'CR' : 'DR'),
    };
  });

  const totalDebit = round2(rows.reduce((sum, row) => sum + row.totalDebit, 0));
  const totalCredit = round2(rows.reduce((sum, row) => sum + row.totalCredit, 0));

  return {
    period,
    rows,
    totalDebit,
    totalCredit,
    isBalanced: totalDebit === totalCredit,
  };
}

export async function getProfitAndLoss(
  orgId: string,
  from?: string,
  to?: string
): Promise<ProfitAndLoss> {
  const period = resolvePeriod(from, to);
  const raw = await loadBalances(orgId, period.from, period.to);

  const income: StatementLine[] = [];
  const expenses: StatementLine[] = [];

  raw.forEach((row) => {
    const debit = Number(row.total_debit || 0);
    const credit = Number(row.total_credit || 0);
    if (row.account_type === 'INCOME') {
      const amount = round2(credit - debit);
      if (amount !== 0) income.push({ code: row.code, name: row.name, group: row.account_group, amount });
    } else if (row.account_type === 'EXPENSE') {
      const amount = round2(debit - credit);
      if (amount !== 0) expenses.push({ code: row.code, name: row.name, group: row.account_group, amount });
    }
  });

  const totalIncome = round2(income.reduce((sum, line) => sum + line.amount, 0));
  const totalExpenses = round2(expenses.reduce((sum, line) => sum + line.amount, 0));

  return {
    period,
    income,
    expenses,
    totalIncome,
    totalExpenses,
    netProfit: round2(totalIncome - totalExpenses),
  };
}

export async function getBalanceSheet(orgId: string, asOf?: string): Promise<BalanceSheet> {
  const period = resolvePeriod(undefined, asOf);
  const raw = await loadBalances(orgId, '1900-01-01', period.to);

  const assets: StatementLine[] = [];
  const liabilities: StatementLine[] = [];
  const equity: StatementLine[] = [];
  let netProfit = 0;

  raw.forEach((row) => {
    const debit = Number(row.total_debit || 0);
    const credit = Number(row.total_credit || 0);
    if (row.account_type === 'ASSET') {
      const amount = round2(debit - credit);
      if (amount !== 0) assets.push({ code: row.code, name: row.name, group: row.account_group, amount });
    } else if (row.account_type === 'LIABILITY') {
      const amount = round2(credit - debit);
      if (amount !== 0) liabilities.push({ code: row.code, name: row.name, group: row.account_group, amount });
    } else if (row.account_type === 'EQUITY') {
      const amount = round2(credit - debit);
      if (amount !== 0) equity.push({ code: row.code, name: row.name, group: row.account_group, amount });
    } else if (row.account_type === 'INCOME') {
      netProfit = round2(netProfit + (credit - debit));
    } else if (row.account_type === 'EXPENSE') {
      netProfit = round2(netProfit - (debit - credit));
    }
  });

  const totalAssets = round2(assets.reduce((sum, line) => sum + line.amount, 0));
  const totalLiabilities = round2(liabilities.reduce((sum, line) => sum + line.amount, 0));
  const totalEquity = round2(equity.reduce((sum, line) => sum + line.amount, 0));

  return {
    asOf: period.to,
    assets,
    liabilities,
    equity,
    totalAssets,
    totalLiabilities,
    totalEquity,
    retainedEarnings: netProfit,
    isBalanced: round2(totalAssets) === round2(totalLiabilities + totalEquity + netProfit),
  };
}
