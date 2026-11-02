import Link from 'next/link';
import { ArrowUpRight, CircleDollarSign, ReceiptText, TrendingUp } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { buttonStyles } from '@/components/ui/button';
import type { InvoiceMetrics } from '@/lib/analytics';
import { formatINR, formatNumber, formatPercent } from '@/lib/format';

export function ReceivableHero({ metrics }: { metrics: InvoiceMetrics }) {
  const rate = Math.min(1, Math.max(0, metrics.collectionRate));
  const progress = metrics.billed > 0 ? (metrics.collected / metrics.billed) * 100 : 0;

  return (
    <Card className="relative overflow-hidden p-5 sm:p-7">
      <div className="ledger-lines pointer-events-none absolute inset-0 opacity-70" aria-hidden="true" />
      <div
        className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-brass-500/10 blur-[80px]"
        aria-hidden="true"
      />
      <div className="relative grid gap-8 lg:grid-cols-[1.35fr_0.65fr] lg:items-center">
        <div>
          <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.24em] text-brass-400/80">
            <CircleDollarSign className="h-3.5 w-3.5" />
            Receivable vault
          </div>
          <p className="mt-3 font-display text-4xl tracking-tight text-slate-50 sm:text-5xl">
            {formatINR(metrics.outstanding)}
          </p>
          <p className="mt-2 max-w-lg text-sm leading-relaxed text-slate-500">
            {metrics.outstandingCount > 0
              ? `${formatNumber(metrics.outstandingCount)} issued ${
                  metrics.outstandingCount === 1 ? 'invoice is' : 'invoices are'
                } awaiting settlement.`
              : 'No issued invoice is awaiting settlement right now.'}
          </p>

          <div className="mt-6 max-w-xl">
            <div className="flex items-center justify-between text-[11px] text-slate-500">
              <span>Collected against billed</span>
              <span className="tabular text-slate-300">{formatPercent(rate)}</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-brass-500 via-brass-400 to-brass-200 transition-[width] duration-500"
                style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
              />
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
                <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.16em] text-slate-600">
                  <ReceiptText className="h-3 w-3" /> Billed
                </div>
                <p className="tabular mt-1 text-sm font-semibold text-slate-200">{formatINR(metrics.billed)}</p>
              </div>
              <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
                <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.16em] text-slate-600">
                  <TrendingUp className="h-3 w-3" /> Collected
                </div>
                <p className="tabular mt-1 text-sm font-semibold text-paid">{formatINR(metrics.collected)}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col items-center justify-center gap-4 lg:border-l lg:border-white/[0.06]">
          <div
            className="relative grid h-36 w-36 place-items-center rounded-full"
            style={{
              background: `conic-gradient(#E2B664 ${rate * 360}deg, rgba(255,255,255,0.055) 0deg)`,
            }}
            role="img"
            aria-label={`Collection rate ${formatPercent(rate)}`}
          >
            <div className="grid h-[7.2rem] w-[7.2rem] place-items-center rounded-full bg-ink-900 shadow-inner">
              <div className="text-center">
                <p className="tabular text-2xl font-semibold text-slate-50">{formatPercent(rate)}</p>
                <p className="mt-0.5 text-[9px] uppercase tracking-[0.2em] text-slate-600">Collected</p>
              </div>
            </div>
          </div>
          <Link href="/receivables" className={buttonStyles({ variant: 'secondary', size: 'sm' })}>
            Review receivables
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </Card>
  );
}
