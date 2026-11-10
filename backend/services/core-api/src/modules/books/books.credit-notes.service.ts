/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Books Module — Credit Notes & Debit Notes
 *
 * A credit note is not a "minus invoice". It is a legal document that must:
 *   - point at the original invoice (GSTR-1 amendment depends on that link),
 *   - carry its own consecutive series per financial year,
 *   - reverse revenue AND output GST in the ledger, and
 *   - never delete or edit the original invoice.
 */

import { db } from '../../core/db/pool';
import { allocateNumber, type QueryFn } from './books.series.service';
import { computeInvoiceTotals, round2, stateCodeFromGstin } from './books.gst';
import { postEntry, withTransaction, ACCOUNT_CODES, type JournalLineInput } from './books.ledger.service';

export interface CreditNoteLineInput {
  description: string;
  qty?: number;
  unitPrice?: number;
  hsnCode?: string;
  gstRate?: number;
}

export interface CreateCreditNoteInput {
  invoiceId: string;
  reason?: string;
  noteDate?: string;
  lines?: CreditNoteLineInput[];
  /** When no lines are given, credit the whole invoice. */
  fullCredit?: boolean;
}

export interface CreditNote {
  id: string;
  org_id: string;
  note_number: string;
  note_date: string;
  invoice_id: string;
  contact_id: string | null;
  reason: string | null;
  taxable_amount: string | number;
  cgst_amount: string | number;
  sgst_amount: string | number;
  igst_amount: string | number;
  total_amount: string | number;
  status: string;
  journal_entry_id: string | null;
  created_at: string;
}

export async function listCreditNotes(orgId: string, limit = 100): Promise<CreditNote[]> {
  const res = await db.query(
    `SELECT * FROM books_credit_notes
      WHERE org_id = $1
      ORDER BY note_date DESC, created_at DESC
      LIMIT $2`,
    [orgId, Math.min(Number(limit) || 100, 200)]
  );
  return res.rows as CreditNote[];
}

export async function createCreditNote(
  orgId: string,
  input: CreateCreditNoteInput
): Promise<CreditNote> {
  if (!input.invoiceId) throw new Error('CREDIT_NOTE_INVALID: invoiceId is required');

  return withTransaction(async (q: QueryFn) => {
    const invoiceRes = await q(
      `SELECT id, invoice_number, contact_id, customer_name, customer_gstin,
              place_of_supply, line_items, taxable_amount, total_amount, tax_amount,
              cgst_amount, sgst_amount, igst_amount, invoice_date, created_at
         FROM books_invoices
        WHERE org_id = $1 AND id::text = $2 AND is_deleted = FALSE
        LIMIT 1`,
      [orgId, input.invoiceId]
    );
    if (invoiceRes.rows.length === 0) {
      throw new Error('CREDIT_NOTE_INVALID: invoice not found for this organisation');
    }
    const invoice = invoiceRes.rows[0];

    const rawLines: CreditNoteLineInput[] = input.lines && input.lines.length > 0
      ? input.lines
      : parseInvoiceLines(invoice.line_items);

    if (rawLines.length === 0 && !input.fullCredit) {
      throw new Error('CREDIT_NOTE_INVALID: provide lines, or set fullCredit to credit the whole invoice');
    }

    const placeOfSupply = invoice.place_of_supply || stateCodeFromGstin(invoice.customer_gstin);
    const totals = computeInvoiceTotals(rawLines, {
      sellerStateCode: null,
      placeOfSupply,
    });

    const noteDate = input.noteDate || new Date().toISOString().slice(0, 10);
    const allocated = await allocateNumber(q, orgId, {
      docType: 'CREDIT_NOTE',
      date: noteDate,
    });

    const noteRes = await q(
      `INSERT INTO books_credit_notes
         (org_id, note_number, note_date, invoice_id, contact_id, reason,
          taxable_amount, cgst_amount, sgst_amount, igst_amount, cess_amount,
          total_amount, status, line_items)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'ISSUED',$13::jsonb)
       RETURNING *`,
      [
        orgId,
        allocated.number,
        noteDate,
        invoice.id,
        invoice.contact_id,
        input.reason?.slice(0, 300) || null,
        totals.taxableAmount,
        totals.cgstAmount,
        totals.sgstAmount,
        totals.igstAmount,
        totals.cessAmount,
        totals.totalAmount,
        JSON.stringify(totals.lines),
      ]
    );
    const note = noteRes.rows[0];

    // Reverse revenue, reverse output GST, reduce the receivable.
    const gstReversal = round2(totals.cgstAmount + totals.sgstAmount + totals.igstAmount);
    const lines: JournalLineInput[] = [
      {
        accountCode: ACCOUNT_CODES.SALES,
        debit: totals.taxableAmount,
        contactId: invoice.contact_id,
        invoiceId: invoice.id,
        note: `Credit note ${allocated.number}`,
      },
      {
        accountCode: ACCOUNT_CODES.ACCOUNTS_RECEIVABLE,
        credit: totals.totalAmount,
        contactId: invoice.contact_id,
        invoiceId: invoice.id,
        note: `Credit note ${allocated.number}`,
      },
    ];
    if (gstReversal > 0) {
      lines.push({
        accountCode: ACCOUNT_CODES.OUTPUT_GST,
        debit: gstReversal,
        invoiceId: invoice.id,
        note: `GST reversal ${allocated.number}`,
      });
    }

    const entry = await postEntry(q, orgId, {
      date: noteDate,
      narration: `Credit note ${allocated.number} against ${invoice.invoice_number}`,
      sourceModule: 'CREDIT_NOTE',
      sourceRefId: note.id,
      lines,
    });

    await q(
      `UPDATE books_credit_notes SET journal_entry_id = $1 WHERE id = $2 AND org_id = $3`,
      [entry.id, note.id, orgId]
    );

    return { ...note, journal_entry_id: entry.id } as CreditNote;
  });
}

function parseInvoiceLines(raw: unknown): CreditNoteLineInput[] {
  let parsed: unknown = raw;
  if (typeof raw === 'string') {
    try {
      parsed = JSON.parse(raw);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(parsed)) return [];
  return parsed
    .map((entry: any) => ({
      description: String(entry?.description ?? ''),
      qty: Number(entry?.qty ?? 1),
      unitPrice: Number(entry?.unitPrice ?? 0),
      hsnCode: entry?.hsnCode ? String(entry.hsnCode) : undefined,
      gstRate: entry?.gstRate !== undefined ? Number(entry.gstRate) : undefined,
    }))
    .filter((line) => line.description && line.unitPrice > 0);
}
