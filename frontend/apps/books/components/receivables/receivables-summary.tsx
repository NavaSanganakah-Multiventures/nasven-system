import { AlertTriangle, CircleDollarSign, Hourglass, Users } from 'lucide-react';
import { Card } from '@/components/ui/card';
import type { Invoice } from '@/lib/types';
import { ageLabel, formatINR, formatNumber } from '@/lib/format';

export function ReceivablesSummary({
  total,
  count,
  overdueAmount,
  overdueCount,
  averageAge,
  customerCount,
  oldest,
}: {
  total: number;
  count: number;
  overdueAmount: number;
  overdueCount: number;
  averageAge: number;
  customerCount: number;
  oldest: Invoice | null;
}) {
  const stats = [
    {
      label: 'Overdue · 31+ days',
      value: formatINR(overdueAmount),
      caption: `${formatNumber(overdueCount)} ${overdueCount === 1 ? 'invoice' : 'invoices'}`,
      icon: AlertTriangle,
      tone: 'text-danger',
    },
    {
      label: 'Open records',
      value: formatNumber(count),
      caption: 'Issued and unsettled',
      icon: Hourglass,
      tone: 'text-brass-300',
    },
    {
      label: 'Average age',
      value: `${averageAge} ${averageAge === 1 ? 'day' : 'days'}`,
      caption: 'Across open invoices',
      icon: CircleDollarSign,
      tone: 'text-issued',
    },
    {
      label: 'Customer accounts',
      value: formatNumber(customerCount),
      caption: 'With outstanding balances',
      icon: Users,
      tone: 'text-slate-300',
    },
  ];

  return (
    <Card className="relative overflow-hidden p-5 sm:p-7">
      <div className="ledger-lines pointer-events-none absolute inset-0 opacity-70" aria-hidden="true" />
      <div
        className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-brass-500/10 blur-[80px]"
        aria-hidden="true"
      />

      <div className="relative grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
        <div>
          <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.24em] text-brass-400/80">
            <Hourglass className="h-3.5 w-3.5" />
            Receivable vault
          </div>
          <p className="mt-3 font-display text-4xl tracking-tight text-slate-50 sm:text-5xl">
            {formatINR(total)}
          </p>
          <p className="mt-2 max-w-lg text-sm leading-relaxed text-slate-500">
            {oldest
              ? `Oldest open exposure is ${oldest.invoice_number} for ${oldest.customer_name}, aged ${ageLabel(oldest.created_at).toLowerCase()}.`
              : 'No issued invoice is awaiting settlement right now.'}
          </p>
          <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-white/[0.06] bg-white/[0.025] px-3 py-1.5 text-[10px] text-slate-500">
            <span className="h-1.5 w-1.5 rounded-full bg-brass-400" aria-hidden="true" />
            Measured from the recorded invoice date
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {stats.map((stat) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.label}
                className="rounded-xl border border-white/[0.06] bg-white/[0.025] px-3.5 py-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[9px] uppercase tracking-[0.14em] text-slate-600">
                    {stat.label}
                  </p>
                  <Icon className={`h-3.5 w-3.5 shrink-0 ${stat.tone}`} />
                </div>
                <p className="tabular mt-2 truncate text-sm font-semibold text-slate-200">
                  {stat.value}
                </p>
                <p className="mt-1 text-[10px] text-slate-600">{stat.caption}</p>
              </div>
            );
          })}
        </div>
      </div>
    </Card>
  );
}
