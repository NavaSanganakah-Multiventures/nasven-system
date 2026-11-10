/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Books Module — Posting Rules (what a business event means in the ledger)
 *
 * This file holds the accounting judgement: which accounts an invoice, a
 * receipt or a credit note touches. The mechanics of writing a balanced entry
 * live in books.ledger.service.ts, so the rule set stays small and reviewable.
 */

import { round2 } from './books.gst';
import { ACCOUNT_CODES, postEntry, type JournalLineInput, type PostedEntry } from './books.ledger.service';
import type { QueryFn } from './books.series.service';
import type { InvoiceTotals } from './books.gst';

/** Dr Accounts Receivable / Cr Sales / Cr Output GST. */
export async function postInvoiceEntry(
  q: QueryFn,
  orgId: string,
  invoice: { id: string; invoice_number: string; contact_id?: string | null; invoice_date?: string | null },
  totals: InvoiceTotals
): Promise<PostedEntry> {
  const lines: JournalLineInput[] = [
    {
      accountCode: ACCOUNT_CODES.ACCOUNTS_RECEIVABLE,
      debit: totals.totalAmount,
      contactId: invoice.contact_id || null,
      invoiceId: invoice.id,
      note: `Invoice ${invoice.invoice_number}`,
    },
    {
      accountCode: ACCOUNT_CODES.SALES,
      credit: totals.taxableAmount,
      contactId: invoice.contact_id || null,
      invoiceId: invoice.id,
      note: `Taxable value ${invoice.invoice_number}`,
    },
  ];

  const gstAmount = round2(totals.cgstAmount + totals.sgstAmount + totals.igstAmount);
  if (gstAmount > 0) {
    lines.push({
      accountCode: ACCOUNT_CODES.OUTPUT_GST,
      credit: gstAmount,
      invoiceId: invoice.id,
      note: `GST ${invoice.invoice_number}`,
    });
  }

  // Rounding difference is absorbed here so the entry still balances exactly.
  if (totals.roundOff !== 0) {
    lines.push({
      accountCode: ACCOUNT_CODES.SALES,
      debit: totals.roundOff < 0 ? Math.abs(totals.roundOff) : 0,
      credit: totals.roundOff > 0 ? totals.roundOff : 0,
      invoiceId: invoice.id,
      note: 'Rounding adjustment',
    });
  }

  return postEntry(q, orgId, {
    date: invoice.invoice_date || null,
    narration: `Invoice ${invoice.invoice_number}`,
    sourceModule: 'INVOICE',
    sourceRefId: invoice.id,
    lines,
  });
}

/** Dr Bank or Cash / Cr Accounts Receivable. */
export async function postPaymentEntry(
  q: QueryFn,
  orgId: string,
  payment: {
    id: string;
    invoice_id: string;
    amount: number;
    payment_method?: string | null;
    contact_id?: string | null;
    paid_at?: string | null;
    receipt_number?: string | null;
  }
): Promise<PostedEntry> {
  const isCash = String(payment.payment_method || '').toUpperCase() === 'CASH';
  return postEntry(q, orgId, {
    date: payment.paid_at || null,
    narration: `Receipt ${payment.receipt_number || payment.id.slice(0, 8)} against invoice`,
    sourceModule: 'PAYMENT',
    sourceRefId: payment.id,
    lines: [
      {
        accountCode: isCash ? ACCOUNT_CODES.CASH : ACCOUNT_CODES.BANK,
        debit: round2(payment.amount),
        contactId: payment.contact_id || null,
        note: 'Money received',
      },
      {
        accountCode: ACCOUNT_CODES.ACCOUNTS_RECEIVABLE,
        credit: round2(payment.amount),
        contactId: payment.contact_id || null,
        invoiceId: payment.invoice_id,
        note: 'Receivable settled',
      },
    ],
  });
}
