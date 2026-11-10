/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Books Module — Double-Entry Ledger Posting Engine
 *
 * THE SUPREME RULE OF THIS FILE:
 *   No rupee enters or leaves the books without a journal entry, and every
 *   journal entry must balance (sum of debits === sum of credits). An
 *   unbalanced entry throws and the surrounding transaction rolls back.
 *
 * Every other Books feature — invoices, payments, credit notes, purchases —
 * posts through postEntry(). Reports read only from books_journal_lines.
 */

import { db } from '../../core/db/pool';
import type { QueryFn } from './books.series.service';

export const ACCOUNT_CODES = {
  ACCOUNTS_RECEIVABLE: '1100',
  BANK: '1200',
  CASH: '1300',
  INPUT_GST: '1400',
  ACCOUNTS_PAYABLE: '2100',
  OUTPUT_GST: '2200',
  EQUITY: '3000',
  SALES: '4000',
  OTHER_INCOME: '4100',
  COGS: '5000',
  DISCOUNT_ALLOWED: '6000',
} as const;

export interface JournalLineInput {
  /** Chart-of-accounts code, e.g. '1100'. Preferred over accountId. */
  accountCode?: string;
  accountId?: string;
  debit?: number;
  credit?: number;
  contactId?: string | null;
  invoiceId?: string | null;
  note?: string | null;
}

export interface JournalEntryInput {
  date?: string | Date | null;
  narration: string;
  sourceModule?: string;
  sourceRefId?: string | null;
  postedBy?: string | null;
  lines: JournalLineInput[];
  /** Set when this entry reverses another entry (credit notes, cancellations). */
  isReversalOf?: string | null;
}

export interface PostedEntry {
  id: string;
  entryNo: string;
  entryDate: string;
  totalDebit: number;
  totalCredit: number;
  lineCount: number;
}

const round2 = (value: number): number => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

function normaliseDate(value?: string | Date | null): string {
  if (!value) return new Date().toISOString().slice(0, 10);
  const parsed = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(parsed.getTime())) return new Date().toISOString().slice(0, 10);
  return parsed.toISOString().slice(0, 10);
}

/**
 * Runs work inside a real transaction when a pool exists, and degrades to the
 * in-memory mock store (test mode) otherwise. The mock store has no
 * transactions, so sequential execution is the honest fallback there.
 */
export async function withTransaction<T>(fn: (q: QueryFn) => Promise<T>): Promise<T> {
  try {
    return await db.transaction((q) => fn(q));
  } catch (err: any) {
    if (String(err?.message || '').includes('pool is not available')) {
      return fn((text, params) => db.query(text, params));
    }
    throw err;
  }
}

async function resolveAccountId(q: QueryFn, orgId: string, line: JournalLineInput): Promise<string> {
  if (line.accountId) return line.accountId;
  if (!line.accountCode) {
    throw new Error('LEDGER_INVALID_LINE: a line needs accountCode or accountId');
  }
  const res = await q(
    `SELECT id FROM books_accounts WHERE org_id = $1 AND code = $2 LIMIT 1`,
    [orgId, line.accountCode]
  );
  if (res.rows.length === 0) {
    throw new Error(`LEDGER_ACCOUNT_MISSING: account ${line.accountCode} is not configured for this organisation`);
  }
  return res.rows[0].id;
}

/**
 * Validates and writes one balanced journal entry.
 * Must be called with a query function from withTransaction().
 */
export async function postEntry(
  q: QueryFn,
  orgId: string,
  input: JournalEntryInput
): Promise<PostedEntry> {
  const lines = (input.lines || []).filter(
    (line) => round2(line.debit ?? 0) !== 0 || round2(line.credit ?? 0) !== 0
  );

  if (lines.length < 2) {
    throw new Error('LEDGER_UNBALANCED: an entry needs at least two non-zero lines');
  }

  let totalDebit = 0;
  let totalCredit = 0;
  for (const line of lines) {
    const debit = round2(line.debit ?? 0);
    const credit = round2(line.credit ?? 0);
    if (debit < 0 || credit < 0) {
      throw new Error('LEDGER_INVALID_LINE: debit and credit must be positive amounts');
    }
    if (debit > 0 && credit > 0) {
      throw new Error('LEDGER_INVALID_LINE: a line cannot carry both a debit and a credit');
    }
    totalDebit = round2(totalDebit + debit);
    totalCredit = round2(totalCredit + credit);
  }

  if (totalDebit !== totalCredit) {
    throw new Error(
      `LEDGER_UNBALANCED: debit ${totalDebit.toFixed(2)} does not equal credit ${totalCredit.toFixed(2)}`
    );
  }
  if (totalDebit === 0) {
    throw new Error('LEDGER_UNBALANCED: an entry of zero value is not allowed');
  }

  const entryDate = normaliseDate(input.date);
  const entryNoRes = await q(
    `SELECT COALESCE(MAX(substring(entry_no from '[0-9]+$')::int), 0) + 1 AS seq
       FROM books_journal_entries
      WHERE org_id = $1 AND entry_no LIKE 'JE-%'`,
    [orgId]
  );
  const seq = Number(entryNoRes.rows[0]?.seq || 1);
  const entryNo = `JE-${entryDate.slice(0, 4)}-${String(seq).padStart(5, '0')}`;

  const entryRes = await q(
    `INSERT INTO books_journal_entries
       (org_id, entry_no, entry_date, narration, source_module, source_ref_id, is_reversal_of, posted_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING id, entry_no, entry_date`,
    [
      orgId,
      entryNo,
      entryDate,
      input.narration.slice(0, 500),
      input.sourceModule || 'MANUAL',
      input.sourceRefId || null,
      input.isReversalOf || null,
      input.postedBy || null,
    ]
  );

  const entry = entryRes.rows[0];

  for (const line of lines) {
    const accountId = await resolveAccountId(q, orgId, line);
    await q(
      `INSERT INTO books_journal_lines
         (org_id, entry_id, account_id, debit, credit, contact_id, invoice_id, line_note)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        orgId,
        entry.id,
        accountId,
        round2(line.debit ?? 0),
        round2(line.credit ?? 0),
        line.contactId || null,
        line.invoiceId || null,
        line.note || null,
      ]
    );
  }

  return {
    id: entry.id,
    entryNo: entry.entry_no,
    entryDate: String(entry.entry_date).slice(0, 10),
    totalDebit,
    totalCredit,
    lineCount: lines.length,
  };
}
