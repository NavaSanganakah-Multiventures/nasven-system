import Link from 'next/link';
import { ArrowUpRight, Users } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/card';
import type { CustomerSummary } from '@/lib/analytics';
import { formatDate, formatINR, formatNumber, initials } from '@/lib/format';

export function CustomerExposure({
  customers,
  total,
}: {
  customers: CustomerSummary[];
  total: number;
}) {
  const visible = customers.slice(0, 6);

  return (
    <Card className="flex h-full flex-col p-5 sm:p-6">
      <CardHeader
        title="Customer exposure"
        description="Accounts carrying an outstanding balance, ranked by value."
        action={
          <Link
            href="/invoices"
            className="inline-flex items-center gap-1 text-[11px] text-brass-300/80 transition-colors hover:text-brass-200"
          >
            Register
            <ArrowUpRight className="h-3 w-3" />
          </Link>
        }
      />

      <div className="mt-5 space-y-1">
        {visible.map((customer) => {
          const share = total > 0 ? customer.outstanding / total : 0;
          return (
            <Link
              key={customer.key}
              href={`/invoices?q=${encodeURIComponent(customer.name)}`}
              className="group block rounded-lg px-2 py-2.5 transition-colors hover:bg-white/[0.03]"
            >
              <div className="flex items-center gap-2.5">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-brass-400/15 bg-brass-400/[0.06] text-[9px] font-semibold text-brass-200/80">
                  {initials(customer.name)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium text-slate-300 transition-colors group-hover:text-slate-100">
                    {customer.name}
                  </p>
                  <p className="mt-0.5 text-[10px] text-slate-600">
                    Last invoice {formatDate(customer.lastInvoiceAt)}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="tabular text-xs font-medium text-slate-200">
                    {formatINR(customer.outstanding)}
                  </p>
                  <p className="mt-0.5 text-[10px] text-slate-600">
                    {formatNumber(customer.invoiceCount)}{' '}
                    {customer.invoiceCount === 1 ? 'record' : 'records'}
                  </p>
                </div>
              </div>
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/[0.04]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-brass-500 to-brass-300"
                  style={{ width: `${Math.min(100, Math.max(0, share * 100))}%` }}
                />
              </div>
            </Link>
          );
        })}
      </div>

      <div className="mt-auto flex items-center justify-between border-t border-white/[0.06] pt-4">
        <span className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.16em] text-slate-600">
          <Users className="h-3 w-3" />
          {formatNumber(customers.length)} {customers.length === 1 ? 'account' : 'accounts'}
        </span>
        <span className="text-[10px] text-slate-600">
          {customers.length > visible.length
            ? `Top ${visible.length} shown`
            : 'All accounts shown'}
        </span>
      </div>
    </Card>
  );
}
