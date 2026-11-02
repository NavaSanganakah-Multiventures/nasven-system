'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Users } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/card';
import { StatusBadge } from '@/components/ui/status-badge';
import { buttonStyles } from '@/components/ui/button';
import { useInvoices } from '@/lib/invoices-context';
import { buildCustomerSummaries } from '@/lib/analytics';
import type { Invoice } from '@/lib/types';
import { formatDate, formatINR, grandTotal, initials } from '@/lib/format';

export function CustomerLedgerCard({ invoice }: { invoice: Invoice }) {
  const { invoices } = useInvoices();
  const key = invoice.customer_name.trim().toLowerCase();
  const summary = useMemo(
    () => buildCustomerSummaries(invoices).find((customer) => customer.key === key) ?? null,
    [invoices, key]
  );
  const related = useMemo(
    () =>
      invoices
        .filter((row) => row.customer_name.trim().toLowerCase() === key)
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
        .slice(0, 4),
    [invoices, key]
  );

  return (
    <Card className="p-5">
      <CardHeader
        title="Customer ledger"
        description="Other live records for the same account."
        action={
          <Link
            href={`/customers`}
            className="inline-flex items-center gap-1 text-[10px] text-brass-300/80 transition-colors hover:text-brass-200"
          >
            Directory
            <ArrowUpRight className="h-3 w-3" />
          </Link>
        }
      />

      <div className="mt-4 flex items-center gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-brass-400/20 bg-brass-400/10 text-[10px] font-semibold text-brass-200">
          {initials(invoice.customer_name)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-medium text-slate-200">{invoice.customer_name}</p>
          <p className="mt-0.5 text-[9px] text-slate-600">
            {summary ? `${summary.invoiceCount} invoice records in the ledger` : 'Single invoice record'}
          </p>
        </div>
      </div>

      {summary ? (
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Stat label="Billed" value={formatINR(summary.billed)} tone="text-slate-200" />
          <Stat label="Open" value={formatINR(summary.outstanding)} tone="text-due" />
          <Stat label="Collected" value={formatINR(summary.paid)} tone="text-paid" />
          <Stat label="Average" value={formatINR(summary.averageInvoice)} tone="text-slate-400" />
        </div>
      ) : null}

      <div className="mt-4 space-y-1.5">
        {related.map((row) => (
          <Link
            key={row.id}
            href={`/invoices/${row.id}`}
            className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.05] bg-white/[0.015] px-2.5 py-2 transition-colors hover:border-brass-400/20 hover:bg-white/[0.035]"
          >
            <span className="min-w-0">
              <span className="block truncate font-mono text-[10px] text-slate-400">
                {row.invoice_number}
                {row.id === invoice.id ? (
                  <span className="ml-1.5 text-[8px] uppercase tracking-[0.1em] text-brass-300/70">
                    Current
                  </span>
                ) : null}
              </span>
              <span className="mt-0.5 flex items-center gap-1.5">
                <StatusBadge status={row.status} className="px-1.5 py-0.5 text-[8px]" />
                <span className="text-[9px] text-slate-600">{formatDate(row.created_at)}</span>
              </span>
            </span>
            <span className="tabular shrink-0 text-[10px] text-slate-300">
              {formatINR(grandTotal(row))}
            </span>
          </Link>
        ))}
      </div>

      <Link
        href={`/invoices?q=${encodeURIComponent(invoice.customer_name)}`}
        className={buttonStyles({ variant: 'ghost', size: 'sm', className: 'mt-3 w-full' })}
      >
        <Users className="h-3.5 w-3.5" />
        Open filtered register
      </Link>
    </Card>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className="rounded-lg border border-white/[0.05] bg-white/[0.015] px-2.5 py-2">
      <p className="text-[8px] uppercase tracking-[0.12em] text-slate-700">{label}</p>
      <p className={`tabular mt-0.5 truncate text-[11px] font-medium ${tone}`}>{value}</p>
    </div>
  );
}
