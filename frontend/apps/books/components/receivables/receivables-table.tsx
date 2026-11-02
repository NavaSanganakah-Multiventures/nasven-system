'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowUpRight } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/card';
import { StatusBadge } from '@/components/ui/status-badge';
import type { Invoice } from '@/lib/types';
import {
  ageLabel,
  daysSince,
  formatDate,
  formatINR,
  grandTotal,
  initials,
} from '@/lib/format';
import { cn } from '@/lib/utils';

function ageTone(days: number): string {
  if (days > 60) return 'border-danger/25 bg-danger/10 text-danger';
  if (days > 30) return 'border-due/25 bg-due/10 text-due';
  if (days > 15) return 'border-issued/25 bg-issued/10 text-issued';
  return 'border-brass-400/25 bg-brass-400/10 text-brass-200';
}

export function ReceivablesTable({ invoices }: { invoices: Invoice[] }) {
  const router = useRouter();

  return (
    <Card className="overflow-hidden">
      <div className="p-5 pb-4 sm:p-6 sm:pb-4">
        <CardHeader
          title="Open invoices"
          description="Every issued invoice awaiting settlement, oldest exposure first."
          action={
            <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[10px] uppercase tracking-[0.12em] text-slate-400">
              {invoices.length} open
            </span>
          }
        />
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-left">
          <thead>
            <tr className="border-y border-white/[0.06] bg-white/[0.015] text-[10px] uppercase tracking-[0.16em] text-slate-600">
              <th className="px-5 py-3 font-medium sm:px-6">Invoice</th>
              <th className="px-3 py-3 font-medium">Customer</th>
              <th className="px-3 py-3 font-medium">Invoice date</th>
              <th className="px-3 py-3 font-medium">Age</th>
              <th className="px-3 py-3 font-medium">Status</th>
              <th className="px-3 py-3 text-right font-medium">Grand total</th>
              <th className="w-12 px-3 py-3 sm:pr-6" />
            </tr>
          </thead>
          <tbody>
            {invoices.map((invoice) => {
              const days = daysSince(invoice.created_at);
              return (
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
                      <span className="max-w-[240px] truncate text-xs text-slate-300">
                        {invoice.customer_name}
                      </span>
                    </div>
                  </td>
                  <td className="px-3 py-3.5 text-[11px] text-slate-500">
                    {formatDate(invoice.created_at)}
                  </td>
                  <td className="px-3 py-3.5">
                    <span
                      className={cn(
                        'inline-flex rounded-full border px-2 py-1 text-[10px] font-medium',
                        ageTone(days)
                      )}
                    >
                      {ageLabel(invoice.created_at)}
                    </span>
                  </td>
                  <td className="px-3 py-3.5">
                    <StatusBadge status={invoice.status} />
                  </td>
                  <td className="tabular px-3 py-3.5 text-right text-xs font-medium text-slate-200">
                    {formatINR(grandTotal(invoice))}
                  </td>
                  <td className="px-3 py-3.5 sm:pr-6">
                    <ArrowUpRight className="h-3.5 w-3.5 text-slate-700 transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-brass-300" />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
