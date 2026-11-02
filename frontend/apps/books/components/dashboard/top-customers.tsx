import Link from 'next/link';
import { ArrowUpRight, Users } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import type { CustomerSummary } from '@/lib/analytics';
import { formatINR, initials } from '@/lib/format';

export function TopCustomers({ customers }: { customers: CustomerSummary[] }) {
  const rows = customers.slice(0, 5);
  const max = Math.max(1, ...rows.map((customer) => customer.billed));

  return (
    <Card className="flex h-full flex-col p-5 sm:p-6">
      <CardHeader
        title="Customer concentration"
        description="Billed value grouped from your live invoice records."
        action={
          <Link
            href="/invoices"
            className="inline-flex items-center gap-1 text-[11px] text-brass-300/80 transition-colors hover:text-brass-200"
          >
            All
            <ArrowUpRight className="h-3 w-3" />
          </Link>
        }
      />

      {rows.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No customers yet"
          description="Customer concentration appears automatically once invoices are recorded."
          className="py-9"
        />
      ) : (
        <div className="mt-6 space-y-4">
          {rows.map((customer) => (
            <Link
              key={customer.key}
              href={`/invoices?q=${encodeURIComponent(customer.name)}`}
              className="group block"
            >
              <div className="flex items-center gap-3">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-white/[0.08] bg-white/[0.03] text-[10px] font-semibold text-slate-400 transition-colors group-hover:border-brass-400/20 group-hover:text-brass-200">
                  {initials(customer.name)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="truncate text-xs font-medium text-slate-300 group-hover:text-slate-100">
                      {customer.name}
                    </p>
                    <p className="tabular shrink-0 text-xs text-slate-300">{formatINR(customer.billed)}</p>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2">
                    <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/[0.05]">
                      <div
                        className="h-full rounded-full bg-brass-400/60 transition-all group-hover:bg-brass-300"
                        style={{ width: `${Math.max(4, (customer.billed / max) * 100)}%` }}
                      />
                    </div>
                    <span className="text-[9px] text-slate-600">{customer.invoiceCount} inv.</span>
                  </div>
                  {customer.outstanding > 0 ? (
                    <p className="mt-1 text-[9px] text-due/70">{formatINR(customer.outstanding)} outstanding</p>
                  ) : (
                    <p className="mt-1 text-[9px] text-slate-700">Fully settled</p>
                  )}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </Card>
  );
}
