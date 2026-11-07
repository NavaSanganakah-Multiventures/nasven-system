import { ReceiptText, ShieldCheck, Sparkles } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { StatusBadge } from '@/components/ui/status-badge';
import { SourceBadge } from '@/components/ui/source-badge';
import { formatDate, formatINR } from '@/lib/format';
import type { InvoiceStatus } from '@/lib/types';

export interface InvoicePreviewTotals {
  subtotal: number;
  tax: number;
  grandTotal: number;
}

export function InvoicePreviewPanel({
  invoiceNumber,
  customerName,
  customerGstin,
  customerEmail,
  sourceModule,
  status,
  totals,
}: {
  invoiceNumber: string;
  customerName: string;
  customerGstin?: string;
  customerEmail?: string;
  sourceModule?: string;
  status: InvoiceStatus;
  totals: InvoicePreviewTotals;
}) {
  return (
    <div className="space-y-4 xl:sticky xl:top-24">
      <Card className="relative overflow-hidden p-5 sm:p-6">
        <div className="ledger-lines pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />
        <div className="relative">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[9px] font-semibold uppercase tracking-[0.22em] text-brass-400/75">
                Invoice preview
              </p>
              <p className="mt-1 font-display text-xl tracking-tight text-slate-50">
                {invoiceNumber.trim() || 'Auto-generated number'}
              </p>
            </div>
            <div className="flex flex-col items-end gap-1.5">
              <StatusBadge status={status} />
              <SourceBadge source={sourceModule || 'MANUAL'} />
            </div>
          </div>

          <dl className="mt-5 space-y-2.5 border-t border-white/[0.06] pt-4 text-xs">
            <div className="flex items-start justify-between gap-4">
              <dt className="text-slate-600">Customer</dt>
              <dd className="max-w-[65%] truncate text-right text-slate-300">
                {customerName.trim() || 'Not entered'}
              </dd>
            </div>
            {customerEmail ? (
              <div className="flex items-center justify-between gap-4">
                <dt className="text-slate-600">Email</dt>
                <dd className="truncate text-right text-slate-400">{customerEmail}</dd>
              </div>
            ) : null}
            {customerGstin ? (
              <div className="flex items-center justify-between gap-4">
                <dt className="text-slate-600">GSTIN</dt>
                <dd className="font-mono text-slate-300">{customerGstin}</dd>
              </div>
            ) : null}
            <div className="flex items-center justify-between gap-4">
              <dt className="text-slate-600">Recorded date</dt>
              <dd className="text-slate-400">{formatDate(new Date())}</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-slate-600">Taxable value</dt>
              <dd className="tabular text-slate-300">{formatINR(totals.subtotal)}</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-slate-600">GST · 18%</dt>
              <dd className="tabular text-slate-300">{formatINR(totals.tax)}</dd>
            </div>
          </dl>

          <div className="mt-4 flex items-end justify-between border-t border-brass-400/20 pt-4">
            <p className="text-[10px] uppercase tracking-[0.16em] text-slate-500">Grand total</p>
            <p className="tabular text-xl font-semibold text-brass-200">{formatINR(totals.grandTotal)}</p>
          </div>

          <p className="mt-4 flex items-start gap-2 text-[10px] leading-relaxed text-slate-600">
            <Sparkles className="mt-0.5 h-3 w-3 shrink-0 text-brass-400/60" />
            The server independently recalculates GST and stores the authoritative totals.
          </p>
        </div>
      </Card>

      <Card className="p-5">
        <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
          <ShieldCheck className="h-3.5 w-3.5 text-brass-400/70" />
          Ledger safeguards
        </div>
        <ul className="mt-3 space-y-2 text-[11px] leading-relaxed text-slate-600">
          <li className="flex items-start gap-2">
            <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-brass-400/60" />
            Record is isolated to your active organization.
          </li>
          <li className="flex items-start gap-2">
            <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-brass-400/60" />
            Cross-module linkage connects Deals, Courses & Subscriptions.
          </li>
          <li className="flex items-start gap-2">
            <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-brass-400/60" />
            Deletion is soft and preserves the audit trail.
          </li>
        </ul>
        <div className="mt-4 flex items-center gap-2 rounded-lg border border-white/[0.05] bg-white/[0.02] px-3 py-2 text-[10px] text-slate-600">
          <ReceiptText className="h-3.5 w-3.5" />
          GST rate is fixed at 18% by Books engine.
        </div>
      </Card>
    </div>
  );
}
