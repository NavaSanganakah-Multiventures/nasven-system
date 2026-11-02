import Link from 'next/link';
import { CalendarClock, CheckCircle, Landmark, Printer, ShieldCheck, Trash2, Send } from 'lucide-react';
import { Button, buttonStyles } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { StatusBadge } from '@/components/ui/status-badge';
import type { Invoice, InvoiceStatus } from '@/lib/types';
import {
  ageLabel,
  formatDateTime,
  formatINR,
  grandTotal,
  shortId,
  toNumber,
} from '@/lib/format';

export function InvoiceRecordPanel({
  invoice,
  onDelete,
  onStatusChange,
}: {
  invoice: Invoice;
  onDelete: () => void;
  onStatusChange?: (status: InvoiceStatus) => void;
}) {
  return (
    <div className="space-y-4">
      <Card className="p-5">
        <CardHeader
          title="Record metadata"
          description="Values exactly as returned by the live Books API."
          action={<StatusBadge status={invoice.status} />}
        />
        <dl className="mt-5 space-y-2.5 text-[11px]">
          <MetaRow label="Invoice number" value={invoice.invoice_number} mono />
          <MetaRow label="Customer" value={invoice.customer_name} />
          <MetaRow label="Recorded" value={formatDateTime(invoice.created_at)} />
          <MetaRow label="Age" value={ageLabel(invoice.created_at)} />
          <MetaRow label="Taxable value" value={formatINR(toNumber(invoice.total_amount))} />
          <MetaRow label="GST · 18%" value={formatINR(toNumber(invoice.tax_amount))} />
          <MetaRow label="Grand total" value={formatINR(grandTotal(invoice))} strong />
          <MetaRow label="Deletion state" value={invoice.is_deleted ? 'Soft-deleted' : 'Active'} />
        </dl>
        <div className="mt-4 space-y-2 border-t border-white/[0.06] pt-4 text-[10px] text-slate-600">
          <p className="flex items-center justify-between gap-3">
            <span>Record ID</span>
            <span className="font-mono text-slate-400" title={invoice.id}>
              {shortId(invoice.id)}
            </span>
          </p>
          <p className="flex items-center justify-between gap-3">
            <span>Organization</span>
            <span className="font-mono text-slate-400" title={invoice.org_id}>
              {shortId(invoice.org_id)}
            </span>
          </p>
        </div>
      </Card>

      <Card className="p-5">
        <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
          <Landmark className="h-3.5 w-3.5 text-brass-400/70" />
          Ledger controls
        </div>
        <p className="mt-3 text-[11px] leading-relaxed text-slate-600">
          Print or save this document as a PDF for delivery. GST and totals are computed by the
          server at the time the invoice is recorded.
        </p>
        <div className="mt-4 space-y-2">
          {onStatusChange && !invoice.is_deleted && invoice.status !== 'PAID' ? (
            <Button
              variant="secondary"
              size="md"
              className="w-full text-emerald-400 hover:text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/10"
              onClick={() => onStatusChange('PAID')}
            >
              <CheckCircle className="h-4 w-4" />
              Mark as Paid
            </Button>
          ) : null}

          {onStatusChange && !invoice.is_deleted && invoice.status === 'DRAFT' ? (
            <Button
              variant="secondary"
              size="md"
              className="w-full text-brass-400 hover:text-brass-300 border-brass-500/30"
              onClick={() => onStatusChange('ISSUED')}
            >
              <Send className="h-4 w-4" />
              Issue Invoice
            </Button>
          ) : null}

          <Button variant="secondary" size="md" className="w-full" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            Print / save as PDF
          </Button>
          <Link
            href="/receivables"
            className={buttonStyles({ variant: 'ghost', size: 'md', className: 'w-full' })}
          >
            <CalendarClock className="h-4 w-4" />
            Review receivables
          </Link>
          <Button
            variant="danger"
            size="md"
            className="w-full"
            onClick={onDelete}
            disabled={invoice.is_deleted}
          >
            <Trash2 className="h-4 w-4" />
            Soft-delete record
          </Button>
        </div>
        <p className="mt-4 flex items-start gap-2 text-[10px] leading-relaxed text-slate-600">
          <ShieldCheck className="mt-0.5 h-3 w-3 shrink-0 text-brass-400/60" />
          Soft deletion preserves the row and its audit timestamp permanently.
        </p>
      </Card>

      <Card className="p-5">
        <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
          <ShieldCheck className="h-3.5 w-3.5 text-brass-400/70" />
          Audit trail
        </div>
        <ol className="mt-3 space-y-3 border-l border-white/[0.08] pl-4">
          <li className="relative">
            <span className="absolute -left-[21px] top-1 h-2 w-2 rounded-full border border-brass-400/40 bg-ink-900" />
            <p className="text-[10px] font-medium text-slate-300">Record created</p>
            <p className="mt-0.5 text-[9px] text-slate-600">{formatDateTime(invoice.created_at)}</p>
          </li>
          {invoice.is_deleted ? (
            <li className="relative">
              <span className="absolute -left-[21px] top-1 h-2 w-2 rounded-full border border-danger/50 bg-ink-900" />
              <p className="text-[10px] font-medium text-danger/90">Soft-deleted</p>
              <p className="mt-0.5 text-[9px] text-slate-600">
                {invoice.deleted_at ? formatDateTime(invoice.deleted_at) : 'Deletion timestamp unavailable'}
              </p>
            </li>
          ) : (
            <li className="relative">
              <span className="absolute -left-[21px] top-1 h-2 w-2 rounded-full border border-paid/40 bg-ink-900" />
              <p className="text-[10px] font-medium text-slate-300">Record active</p>
              <p className="mt-0.5 text-[9px] text-slate-600">
                {invoice.status === 'PAID'
                  ? 'PAID status · settlement timestamp recorded'
                  : `Current status ${invoice.status}`}
              </p>
            </li>
          )}
        </ol>
      </Card>
    </div>
  );
}

function MetaRow({
  label,
  value,
  mono = false,
  strong = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
  strong?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="shrink-0 text-slate-600">{label}</dt>
      <dd
        className={[
          'min-w-0 truncate text-right',
          mono ? 'font-mono text-[10px]' : '',
          strong ? 'font-semibold text-brass-200' : 'text-slate-300',
        ].join(' ')}
        title={value}
      >
        {value}
      </dd>
    </div>
  );
}
