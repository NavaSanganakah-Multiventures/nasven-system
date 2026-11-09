import Link from 'next/link';
import { ArrowUpRight, FilePlus2, Mail, ReceiptText, Users } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { StatusBadge } from '@/components/ui/status-badge';
import { buttonStyles } from '@/components/ui/button';
import type { CustomerSummary } from '@/lib/analytics';
import type { Invoice } from '@/lib/types';
import {
  formatDate,
  formatINR,
  formatPercent,
  grandTotal,
  initials,
} from '@/lib/format';

export function CustomerProfile({
  customer,
  invoices,
}: {
  customer: CustomerSummary | null;
  invoices: Invoice[];
}) {
  if (!customer) {
    return (
      <Card className="h-full">
        <EmptyState
          icon={Users}
          title="Select a customer"
          description="Choose a customer from the directory to inspect their ledger profile."
          className="py-12"
        />
      </Card>
    );
  }

  const settledRate = customer.billed > 0 ? customer.paid / customer.billed : 0;
  const openRate = customer.billed > 0 ? customer.outstanding / customer.billed : 0;

  return (
    <div className="space-y-4 xl:sticky xl:top-24">
      <Card className="p-5">
        <div className="flex items-start gap-3">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-brass-400/25 bg-gradient-to-br from-brass-400/20 to-brass-500/5 text-sm font-semibold text-brass-200">
            {initials(customer.name)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[9px] uppercase tracking-[0.18em] text-slate-600">Customer profile</p>
            <h2 className="mt-0.5 truncate text-sm font-semibold text-slate-100" title={customer.name}>
              {customer.name}
            </h2>
            <div className="mt-0.5 flex items-center gap-2 text-[10px] text-slate-500">
              <span>{customer.invoiceCount > 0 ? `First invoice ${formatDate(customer.firstInvoiceAt)}` : 'CRM Lead / Account'}</span>
              {customer.contactId ? (
                <span className="rounded bg-sky-950/60 px-1.5 py-0.2 text-[9px] font-mono text-sky-400 border border-sky-800/40">
                  CRM Synced
                </span>
              ) : null}
            </div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <Figure label="Lifetime billed" value={formatINR(customer.billed)} tone="text-slate-100" />
          <Figure label="Collected" value={formatINR(customer.paid)} tone="text-paid" />
          <Figure label="Open balance" value={formatINR(customer.outstanding)} tone="text-due" />
          <Figure label="GST accrued" value={formatINR(customer.tax)} tone="text-issued" />
        </div>

        <div className="mt-4 space-y-2">
          <div className="flex items-center justify-between text-[9px] uppercase tracking-[0.14em] text-slate-600">
            <span>Settlement mix</span>
            <span className="tabular text-slate-400">{formatPercent(settledRate)} settled</span>
          </div>
          <div className="flex h-1.5 overflow-hidden rounded-full bg-white/[0.05]">
            <span className="h-full bg-paid" style={{ width: `${settledRate * 100}%` }} />
            <span className="h-full bg-due" style={{ width: `${openRate * 100}%` }} />
          </div>
          <div className="flex items-center justify-between text-[9px] text-slate-600">
            <span>{customer.invoiceCount} invoices · avg {formatINR(customer.averageInvoice)}</span>
            {customer.draft > 0 ? (
              <span className="text-slate-500">{formatINR(customer.draft)} drafts</span>
            ) : null}
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-2">
          <Link
            href={`/invoices?q=${encodeURIComponent(customer.name)}`}
            className={buttonStyles({ variant: 'secondary', size: 'sm', className: 'w-full' })}
          >
            <ReceiptText className="h-3.5 w-3.5" />
            View all invoices
            <ArrowUpRight className="ml-auto h-3 w-3" />
          </Link>
          <Link
            href={`/invoices/new?customerName=${encodeURIComponent(customer.name)}${customer.contactId ? `&contactId=${encodeURIComponent(customer.contactId)}` : ''}${customer.email ? `&customerEmail=${encodeURIComponent(customer.email)}` : ''}${customer.phone ? `&customerPhone=${encodeURIComponent(customer.phone)}` : ''}`}
            className={buttonStyles({ variant: 'ghost', size: 'sm', className: 'w-full' })}
          >
            <FilePlus2 className="h-3.5 w-3.5" />
            Create invoice for this customer
          </Link>
        </div>
      </Card>

      <Card className="p-5">
        <CardHeader
          title="Recent activity"
          description="Latest invoice records for this customer."
        />
        {invoices.length === 0 ? (
          <p className="mt-4 text-[11px] text-slate-600">No live records available.</p>
        ) : (
          <div className="mt-3 space-y-2">
            {invoices.slice(0, 5).map((invoice) => (
              <Link
                key={invoice.id}
                href={`/invoices/${invoice.id}`}
                className="group flex items-center justify-between gap-3 rounded-lg border border-white/[0.05] bg-white/[0.015] px-2.5 py-2 transition-colors hover:border-brass-400/20 hover:bg-white/[0.035]"
              >
                <span className="min-w-0">
                  <span className="block truncate font-mono text-[10px] text-brass-200/80 group-hover:text-brass-100">
                    {invoice.invoice_number}
                  </span>
                  <span className="mt-0.5 flex items-center gap-1.5">
                    <StatusBadge status={invoice.status} className="px-1.5 py-0.5 text-[8px]" />
                    <span className="text-[9px] text-slate-600">{formatDate(invoice.created_at)}</span>
                  </span>
                </span>
                <span className="tabular shrink-0 text-[10px] font-medium text-slate-300">
                  {formatINR(grandTotal(invoice))}
                </span>
              </Link>
            ))}
          </div>
        )}
        <p className="mt-4 flex items-start gap-1.5 border-t border-white/[0.06] pt-3 text-[9px] leading-relaxed text-slate-700">
          <Mail className="mt-0.5 h-2.5 w-2.5 shrink-0" />
          Customer contact details are not exposed by the Books API. Only ledger data is shown.
        </p>
      </Card>
    </div>
  );
}

function Figure({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className="rounded-lg border border-white/[0.05] bg-white/[0.015] px-2.5 py-2">
      <p className="text-[8px] uppercase tracking-[0.12em] text-slate-700">{label}</p>
      <p className={`tabular mt-0.5 truncate text-[11px] font-medium ${tone}`}>{value}</p>
    </div>
  );
}
