import Link from 'next/link';
import { ArrowUpRight, CircleDollarSign, TrendingUp } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/card';
import type { InvoiceMetrics } from '@/lib/analytics';
import { formatINR, formatPercent } from '@/lib/format';

export function CashPosition({ metrics }: { metrics: InvoiceMetrics }) {
  const rate = Math.min(1, Math.max(0, metrics.collectionRate));
  const degrees = rate * 360;

  return (
    <Card className="flex h-full flex-col p-4 sm:p-5">
      <CardHeader
        title="Cash position"
        description="All-time settlement position across the live ledger."
        action={
          <Link
            href="/receivables"
            className="inline-flex items-center gap-1 text-[10px] text-brass-300/80 transition-colors hover:text-brass-200"
          >
            Receivables
            <ArrowUpRight className="h-3 w-3" />
          </Link>
        }
      />

      <div className="mt-5 flex flex-1 flex-col items-center justify-center gap-5 sm:flex-row sm:justify-start">
        <div
          className="relative grid h-32 w-32 shrink-0 place-items-center rounded-full"
          style={{
            background: `conic-gradient(#e2b664 0deg ${degrees}deg, rgba(255,255,255,0.055) ${degrees}deg 360deg)`,
          }}
          role="img"
          aria-label={`Collection rate ${formatPercent(rate)}`}
        >
          <div className="grid h-[6.3rem] w-[6.3rem] place-items-center rounded-full bg-ink-900 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
            <div className="text-center">
              <p className="tabular text-2xl font-semibold text-slate-50">{formatPercent(rate)}</p>
              <p className="mt-0.5 text-[8px] uppercase tracking-[0.18em] text-slate-600">Collected</p>
            </div>
          </div>
        </div>

        <div className="min-w-0 flex-1 space-y-3">
          <div>
            <p className="flex items-center gap-1.5 text-[9px] uppercase tracking-[0.16em] text-slate-600">
              <TrendingUp className="h-2.5 w-2.5 text-paid" /> Collected
            </p>
            <p className="tabular mt-0.5 truncate text-base font-semibold text-paid">
              {formatINR(metrics.collected)}
            </p>
          </div>
          <div>
            <p className="flex items-center gap-1.5 text-[9px] uppercase tracking-[0.16em] text-slate-600">
              <CircleDollarSign className="h-2.5 w-2.5 text-due" /> Open balance
            </p>
            <p className="tabular mt-0.5 truncate text-base font-semibold text-due">
              {formatINR(metrics.outstanding)}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 border-t border-white/[0.06] pt-2.5 text-[10px]">
            <div>
              <p className="text-[8px] uppercase tracking-[0.12em] text-slate-700">Average invoice</p>
              <p className="tabular mt-0.5 truncate text-slate-400">{formatINR(metrics.averageInvoice)}</p>
            </div>
            <div>
              <p className="text-[8px] uppercase tracking-[0.12em] text-slate-700">GST accrued</p>
              <p className="tabular mt-0.5 truncate text-slate-400">{formatINR(metrics.tax)}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-4 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-[9px] leading-relaxed text-slate-600">
        {metrics.outstandingCount > 0
          ? `${metrics.outstandingCount} open ${metrics.outstandingCount === 1 ? 'invoice is' : 'invoices are'} being tracked against the receivable vault.`
          : 'No issued invoice is awaiting settlement. The receivable vault is clear.'}
      </div>
    </Card>
  );
}
