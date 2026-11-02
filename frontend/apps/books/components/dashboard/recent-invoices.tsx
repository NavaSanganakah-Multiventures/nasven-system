'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowUpRight, FileText, Plus } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { StatusBadge } from '@/components/ui/status-badge';
import { buttonStyles } from '@/components/ui/button';
import type { Invoice } from '@/lib/types';
import { formatDate, formatINR, grandTotal, initials } from '@/lib/format';

export function RecentInvoices({ invoices }: { invoices: Invoice[] }) {
  const router = useRouter();
  const rows = invoices.slice(0, 5);

  return (
    <Card className="overflow-hidden">
      <div className="p-5 pb-4 sm:p-6 sm:pb-4">
        <CardHeader
          title="Recent invoices"
          description="The newest records in your organization ledger."
          action={
            <Link
              href="/invoices"
              className="inline-flex items-center gap-1 text-[11px] text-brass-300/80 transition-colors hover:text-brass-200"
            >
              View all
              <ArrowUpRight className="h-3 w-3" />
            </Link>
          }
        />
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No invoices in the ledger"
          description="Create the first GST invoice to start building your financial record."
          action={
            <Link href="/invoices/new" className={buttonStyles({ variant: 'primary', size: 'sm' })}>
              <Plus className="h-3.5 w-3.5" />
              Create invoice
            </Link>
          }
          className="py-10"
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-left">
            <thead>
              <tr className="border-y border-white/[0.06] bg-white/[0.015] text-[10px] uppercase tracking-[0.16em] text-slate-600">
                <th className="px-5 py-2.5 font-medium sm:px-6">Invoice</th>
                <th className="px-3 py-2.5 font-medium">Customer</th>
                <th className="px-3 py-2.5 font-medium">Date</th>
                <th className="px-3 py-2.5 font-medium">Status</th>
                <th className="px-5 py-2.5 text-right font-medium sm:px-6">Total</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((invoice) => (
                <tr
                  key={invoice.id}
                  onClick={() => router.push(`/invoices/${invoice.id}`)}
                  className="group cursor-pointer border-b border-white/[0.04] transition-colors last:border-0 hover:bg-white/[0.025]"
                >
                  <td className="px-5 py-3.5 sm:px-6">
                    <Link
                      href={`/invoices/${invoice.id}`}
                      onClick={(event) => event.stopPropagation()}
                      className="tabular font-mono text-xs text-brass-200/90 transition-colors hover:text-brass-100"
                    >
                      {invoice.invoice_number}
                    </Link>
                  </td>
                  <td className="px-3 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-white/[0.08] bg-white/[0.03] text-[9px] font-semibold text-slate-400">
                        {initials(invoice.customer_name)}
                      </span>
                      <span className="max-w-[190px] truncate text-xs text-slate-300">
                        {invoice.customer_name}
                      </span>
                    </div>
                  </td>
                  <td className="px-3 py-3.5 text-[11px] text-slate-500">{formatDate(invoice.created_at)}</td>
                  <td className="px-3 py-3.5">
                    <StatusBadge status={invoice.status} />
                  </td>
                  <td className="tabular px-5 py-3.5 text-right text-xs font-medium text-slate-200 sm:px-6">
                    {formatINR(grandTotal(invoice))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
