/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Books Module — Consecutive Document Numbering Series
 *
 * GST requires an invoice series that is:
 *   - per financial year (1 April - 31 March),
 *   - consecutive with no gaps,
 *   - unique per GSTIN branch,
 *   - never reused, even after cancellation.
 *
 * Allocation runs inside the caller's transaction so a rolled-back invoice
 * never burns a number.
 */

import { db } from '../../core/db/pool';
import { fiscalYearFor } from './books.gst';

export type DocumentType =
  | 'INVOICE'
  | 'CREDIT_NOTE'
  | 'DEBIT_NOTE'
  | 'PURCHASE'
  | 'RECEIPT'
  | 'JOURNAL';

/** Minimal query signature so this can join any open transaction. */
export type QueryFn = (text: string, params?: any[]) => Promise<{ rows: any[] }>;

export interface AllocateOptions {
  docType: DocumentType;
  /** Branch GSTIN. Null means a single-GSTIN organisation. */
  gstin?: string | null;
  /** Document date; decides the financial year. */
  date?: Date | string | null;
  /** Fallback prefix when no series row exists yet, e.g. 'INV'. */
  fallbackPrefix?: string;
}

export interface AllocatedNumber {
  number: string;
  sequence: number;
  fiscalYear: string;
  prefix: string;
}

const DEFAULT_PADDING = 4;

function toDate(value?: Date | string | null): Date {
  if (!value) return new Date();
  const parsed = value instanceof Date ? value : new Date(value);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

function format(prefix: string, sequence: number, padding: number): string {
  const width = Number.isFinite(padding) && padding > 0 ? Math.min(padding, 10) : DEFAULT_PADDING;
  return `${prefix}${String(sequence).padStart(width, '0')}`;
}

/**
 * Atomically reserves the next number for a document type.
 * The UPDATE ... RETURNING makes concurrent allocations safe without locks
 * held by application code.
 */
export async function allocateNumber(
  q: QueryFn,
  orgId: string,
  options: AllocateOptions
): Promise<AllocatedNumber> {
  const fiscalYear = fiscalYearFor(toDate(options.date));
  const gstin = options.gstin?.trim() || null;
  const fallbackPrefix = options.fallbackPrefix || defaultPrefix(options.docType);

  await q(
    `INSERT INTO books_number_series (org_id, doc_type, gstin, fiscal_year, prefix, next_number)
     VALUES ($1, $2, $3, $4, $5, 1)
     ON CONFLICT (org_id, doc_type, gstin, fiscal_year) DO NOTHING`,
    [orgId, options.docType, gstin, fiscalYear, fallbackPrefix]
  );

  const res = await q(
    `UPDATE books_number_series
        SET next_number = next_number + 1
      WHERE org_id = $1
        AND doc_type = $2
        AND gstin IS NOT DISTINCT FROM $3
        AND fiscal_year = $4
      RETURNING next_number - 1 AS allocated, prefix, padding`,
    [orgId, options.docType, gstin, fiscalYear]
  );

  const row = res.rows[0];
  if (!row) {
    throw new Error('BOOKS_SERIES_UNAVAILABLE: unable to allocate a document number');
  }

  const sequence = Number(row.allocated || 1);
  const prefix = row.prefix ?? fallbackPrefix;
  return {
    number: format(prefix, sequence, Number(row.padding ?? DEFAULT_PADDING)),
    sequence,
    fiscalYear,
    prefix,
  };
}

export function defaultPrefix(docType: DocumentType): string {
  switch (docType) {
    case 'INVOICE':
      return 'INV-';
    case 'CREDIT_NOTE':
      return 'CN-';
    case 'DEBIT_NOTE':
      return 'DN-';
    case 'PURCHASE':
      return 'PB-';
    case 'RECEIPT':
      return 'RCPT-';
    default:
      return 'JE-';
  }
}

/** Convenience wrapper for callers that are not already in a transaction. */
export async function nextDocumentNumber(
  orgId: string,
  options: AllocateOptions
): Promise<AllocatedNumber> {
  return db.transaction((q) => allocateNumber(q, orgId, options));
}

/** Lists the configured series for an organisation (Settings screen). */
export async function listSeries(orgId: string, fiscalYear?: string): Promise<any[]> {
  const params: any[] = [orgId];
  let sql = `SELECT * FROM books_number_series WHERE org_id = $1`;
  if (fiscalYear) {
    params.push(fiscalYear);
    sql += ` AND fiscal_year = $2`;
  }
  sql += ` ORDER BY fiscal_year DESC, doc_type ASC, gstin ASC NULLS FIRST`;
  const res = await db.query(sql, params);
  return res.rows;
}
