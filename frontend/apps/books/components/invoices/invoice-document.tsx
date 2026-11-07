import { BrandMark } from '@/components/brand-mark';
import { CIN, LEGAL_NAME, REGISTERED_OFFICE, SUPPORT_EMAIL, statusMeta } from '@/lib/constants';
import {
  amountInWords,
  formatDate,
  formatINR,
  grandTotal,
  parseLineItems,
  shortId,
  toNumber,
} from '@/lib/format';
import type { Invoice } from '@/lib/types';
import { cn } from '@/lib/utils';

const lineItemFallback = (amount: string | number) => [
  { description: 'Invoice value as recorded', qty: 1, unitPrice: toNumber(amount) },
];

export function InvoiceDocument({ invoice }: { invoice: Invoice }) {
  const parsedItems = parseLineItems(invoice.line_items);
  const items = parsedItems.length > 0 ? parsedItems : lineItemFallback(invoice.total_amount);
  const taxable = toNumber(invoice.total_amount);
  const tax = toNumber(invoice.tax_amount);
  const total = grandTotal(invoice);
  const meta = statusMeta(invoice.status);

  return (
    <article
      className="print-sheet relative overflow-hidden rounded-2xl"
      aria-label={`Invoice document ${invoice.invoice_number}`}
    >
      <div className="h-1.5 bg-gradient-to-r from-[#a9762c] via-[#e2b664] to-[#f8e6bd]" aria-hidden="true" />

      <div className="px-5 py-7 sm:px-9 sm:py-9">
        <header className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <BrandMark size={44} className="border-[#d9c9a5] shadow-none" />
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.3em] text-[#a9762c]">
                Nasven Books
              </p>
              <h2 className="mt-1 max-w-[300px] font-display text-lg leading-tight text-[#1c2430]">
                {LEGAL_NAME}
              </h2>
              <p className="mt-1 text-[10px] tracking-wide text-[#8a7a60]">CIN {CIN}</p>
            </div>
          </div>

          <div className="sm:text-right">
            <p className="font-display text-2xl tracking-tight text-[#1c2430]">Tax invoice</p>
            <p className="mt-1 font-mono text-xs text-[#8a6a2f]">{invoice.invoice_number}</p>
            <p className="mt-2 text-[10px] uppercase tracking-[0.16em] text-[#8a7a60]">
              Recorded {formatDate(invoice.created_at)}
            </p>
            <span
              className={cn(
                'mt-3 inline-block rotate-[-3deg] rounded border-2 px-3 py-1 text-[9px] font-bold uppercase tracking-[0.22em]',
                meta.stamp
              )}
            >
              {meta.label}
            </span>
          </div>
        </header>

        <div className="mt-7 grid gap-5 border-y border-[#e7ddc8] py-5 sm:grid-cols-2">
          <div>
            <p className="text-[9px] font-semibold uppercase tracking-[0.2em] text-[#8a7a60]">
              Billed to
            </p>
            <p className="mt-2 text-sm font-semibold text-[#1c2430]">{invoice.customer_name}</p>
            {invoice.customer_gstin ? (
              <p className="mt-0.5 font-mono text-[10px] text-[#4b5563]">GSTIN: {invoice.customer_gstin}</p>
            ) : null}
            {invoice.billing_address ? (
              <p className="mt-0.5 text-[10px] text-[#4b5563]">{invoice.billing_address}</p>
            ) : null}
            {invoice.customer_email || invoice.customer_phone ? (
              <p className="mt-0.5 text-[10px] text-[#6b7280]">
                {[invoice.customer_email, invoice.customer_phone].filter(Boolean).join(' · ')}
              </p>
            ) : null}
            <p className="mt-1 text-[10px] text-[#8a7a60]">Customer account · organization ledger</p>
          </div>
          <div className="sm:text-right">
            <p className="text-[9px] font-semibold uppercase tracking-[0.2em] text-[#8a7a60]">
              Issuer
            </p>
            <p className="mt-2 text-[10px] leading-relaxed text-[#4b5563]">{REGISTERED_OFFICE}</p>
            <p className="mt-1 text-[10px] text-[#8a7a60]">{SUPPORT_EMAIL}</p>
          </div>
        </div>

        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[520px] text-left">
            <thead>
              <tr className="bg-[#f6efdf] text-[9px] uppercase tracking-[0.14em] text-[#7a6a50]">
                <th className="w-8 px-3 py-2 font-semibold">#</th>
                <th className="px-3 py-2 font-semibold">Description</th>
                <th className="px-3 py-2 text-right font-semibold">Qty</th>
                <th className="px-3 py-2 text-right font-semibold">Rate</th>
                <th className="px-3 py-2 text-right font-semibold">Amount</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, index) => {
                const amount = toNumber(item.qty) * toNumber(item.unitPrice);
                return (
                  <tr key={`${item.description}-${index}`} className="border-b border-[#eee4d0]">
                    <td className="tabular px-3 py-3 text-[10px] text-[#a08c66]">
                      {String(index + 1).padStart(2, '0')}
                    </td>
                    <td className="px-3 py-3 text-[11px] text-[#1c2430]">
                      {item.description || 'Line item'}
                    </td>
                    <td className="tabular px-3 py-3 text-right text-[11px] text-[#4b5563]">
                      {toNumber(item.qty)}
                    </td>
                    <td className="tabular px-3 py-3 text-right text-[11px] text-[#4b5563]">
                      {formatINR(item.unitPrice)}
                    </td>
                    <td className="tabular px-3 py-3 text-right text-[11px] font-medium text-[#1c2430]">
                      {formatINR(amount)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="mt-6 flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-xs">
            <p className="text-[9px] font-semibold uppercase tracking-[0.2em] text-[#8a7a60]">
              Amount in words
            </p>
            <p className="mt-1.5 text-[11px] leading-relaxed text-[#4b5563]">
              {amountInWords(total)}
            </p>
          </div>

          <dl className="w-full space-y-2 text-[11px] sm:max-w-[260px]">
            <div className="flex items-center justify-between gap-6">
              <dt className="text-[#6b7280]">Taxable value</dt>
              <dd className="tabular font-medium text-[#1c2430]">{formatINR(taxable)}</dd>
            </div>
            <div className="flex items-center justify-between gap-6">
              <dt className="text-[#6b7280]">GST · 18%</dt>
              <dd className="tabular font-medium text-[#1c2430]">{formatINR(tax)}</dd>
            </div>
            <div className="flex items-center justify-between gap-6 border-t border-[#d9c9a5] pt-2.5">
              <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#1c2430]">
                Grand total
              </dt>
              <dd className="tabular text-base font-semibold text-[#8a6a2f]">{formatINR(total)}</dd>
            </div>
          </dl>
        </div>

        <footer className="mt-7 border-t border-[#e7ddc8] pt-4">
          <p className="text-[9px] leading-relaxed text-[#8a7a60]">
            System-generated record from NASVEN Books. GST is computed at 18% by the Books engine.
            This document reflects the live ledger entry and is not valid if altered.
          </p>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[9px] uppercase tracking-[0.16em] text-[#a08c66]">
            <span>Ledger record {shortId(invoice.id)}</span>
            <span>{invoice.is_deleted ? 'Soft-deleted record' : 'Active record'}</span>
          </div>
        </footer>
      </div>
    </article>
  );
}
