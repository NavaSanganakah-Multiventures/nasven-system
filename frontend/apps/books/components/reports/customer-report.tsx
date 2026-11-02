import Link from 'next/link';
import { ArrowUpRight, Users } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import type { CustomerSummary } from '@/lib/analytics';
import { formatINR, initials } from '@/lib/format';

export function CustomerReport({ customers }: { customers: CustomerSummary[] }) {
  const rows = customers.slice(0, 8);

  return (
    <Card className="flex h-full flex-col overflow-hidden">
      <div className="p-4 pb-3 sm:p-5 sm:pb-3">
        <CardHeader
          title="Customer value report"
          description="Billed value for the selected period, highest first."
          action={
            <Link
              href="/customers"
              className="inline-flex items-center gap-1 text-[10px] text-brass-300/80 transition-colors hover:text-brass-200"
            >
              Directory
              <ArrowUpRight className="h-3 w-3" />
            </Link>
          }
        />
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No customer activity"
          description="No invoices were recorded in this period."
          className="py-10"
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left">
            <thead>
              <tr className="border-y border-white/[0.06] bg-white/[0.015] text-[9px] uppercase tracking-[0.14em] text-slate-600">
                <th className="px-4 py-2 font-medium sm:px-5">Customer</th>
                <th className="px-3 py-2 text-right font-medium">Invoices</th>
                <th className="px-3 py-2 text-right font-medium">Billed</th>
                <th className="px-3 py-2 text-right font-medium">Collected</th>
                <th className="px-4 py-2 text-right font-medium sm:px-5">Open</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((customer) => (
                <tr key={customer.key} className="border-b border-white/[0.04] last:border-0 hover:bg-white/[0.02]">
                  <td className="px-4 py-2.5 sm:px-5">
                    <Link
                      href={`/invoices?q=${encodeURIComponent(customer.name)}`}
                      className="flex items-center gap-2"
                    >
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-white/[0.08] bg-white/[0.03] text-[8px] font-semibold text-slate-400">
                        {initials(customer.name)}
                      </span>
                      <span className="max-w-[180px] truncate text-[11px] text-slate-300">
                        {customer.name}
                      </span>
                    </Link>
                  </td>
                  <td className="tabular px-3 py-2.5 text-right text-[10px] text-slate-600">
                    {customer.invoiceCount}
                  </td>
                  <td className="tabular px-3 py-2.5 text-right text-[10px] text-slate-300">
                    {formatINR(customer.billed)}
                  </td>
                  <td className="tabular px-3 py-2.5 text-right text-[10px] text-paid/90">
                    {formatINR(customer.paid)}
                  </td>
                  <td className="tabular px-4 py-2.5 text-right text-[10px] text-due sm:px-5">
                    {formatINR(customer.outstanding)}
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
