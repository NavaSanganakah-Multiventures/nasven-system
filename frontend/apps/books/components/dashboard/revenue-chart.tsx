'use client';

import { BarChart3, TrendingUp } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import type { MonthlyPoint } from '@/lib/analytics';
import { formatINR, formatINRShort, formatPercent } from '@/lib/format';
import { cn } from '@/lib/utils';

export function RevenueChart({
  series,
  periodLabel,
}: {
  series: MonthlyPoint[];
  periodLabel: string;
}) {
  const max = Math.max(1, ...series.map((point) => Math.max(point.billed, point.collected)));
  const hasActivity = series.some((point) => point.billed > 0 || point.collected > 0);
  const billedTotal = series.reduce((sum, point) => sum + point.billed, 0);
  const collectedTotal = series.reduce((sum, point) => sum + point.collected, 0);
  const openTotal = Math.max(0, billedTotal - collectedTotal);
  const rate = billedTotal > 0 ? collectedTotal / billedTotal : 0;
  const peak = series.reduce(
    (best, point) => (point.billed > best.billed ? point : best),
    series[0] ?? { label: '—', billed: 0 }
  );

  return (
    <Card className="flex h-full flex-col p-4 sm:p-5">
      <CardHeader
        title="Billing & collections"
        description={`Monthly movement across the ${periodLabel.toLowerCase()} window, from live invoice records.`}
        action={
          <div className="flex items-center gap-3 text-[9px] uppercase tracking-[0.12em] text-slate-600">
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-brass-400" /> Billed
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-paid" /> Collected
            </span>
          </div>
        }
      />

      {!hasActivity ? (
        <EmptyState
          icon={BarChart3}
          title="No billing movement yet"
          description="Once invoices are issued or settled, monthly billed and collected values appear here."
          className="py-12"
        />
      ) : (
        <div className="mt-5 flex flex-1 flex-col">
          <div className="flex min-h-[230px] flex-1 gap-3">
            <div className="flex w-10 shrink-0 flex-col justify-between pb-5 text-right text-[9px] tabular text-slate-700">
              <span>{formatINRShort(max)}</span>
              <span>{formatINRShort((max * 2) / 3)}</span>
              <span>{formatINRShort(max / 3)}</span>
              <span>₹0</span>
            </div>

            <div className="relative min-w-0 flex-1">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-white/[0.06]" />
              <div className="pointer-events-none absolute inset-x-0 top-1/3 h-px bg-white/[0.04]" />
              <div className="pointer-events-none absolute inset-x-0 top-2/3 h-px bg-white/[0.04]" />
              <div className="pointer-events-none absolute inset-x-0 bottom-5 h-px bg-white/[0.07]" />

              <div
                className="flex h-[calc(100%-1.25rem)] items-end gap-1.5 sm:gap-2"
                style={{ minWidth: series.length > 8 ? 620 : undefined }}
              >
                {series.map((point) => {
                  const billedHeight = point.billed > 0 ? Math.max(3, (point.billed / max) * 100) : 0;
                  const collectedHeight =
                    point.collected > 0 ? Math.max(3, (point.collected / max) * 100) : 0;
                  return (
                    <div
                      key={point.key}
                      className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end"
                      aria-label={`${point.label}: billed ${formatINR(point.billed)}, collected ${formatINR(point.collected)}`}
                    >
                      <div className="relative flex h-full w-full items-end justify-center gap-1">
                        <div
                          className="relative w-full max-w-[9px] rounded-t-[2px] bg-gradient-to-t from-brass-600/60 to-brass-300 transition-opacity group-hover:opacity-100"
                          style={{ height: `${billedHeight}%` }}
                        >
                          <span className="pointer-events-none absolute -top-7 left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded border border-white/10 bg-ink-900 px-1.5 py-0.5 text-[9px] text-brass-200 shadow-xl group-hover:block">
                            {formatINRShort(point.billed)}
                          </span>
                        </div>
                        <div
                          className="relative w-full max-w-[9px] rounded-t-[2px] bg-gradient-to-t from-emerald-700/60 to-paid transition-opacity group-hover:opacity-100"
                          style={{ height: `${collectedHeight}%` }}
                        >
                          <span className="pointer-events-none absolute -top-7 left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded border border-white/10 bg-ink-900 px-1.5 py-0.5 text-[9px] text-paid shadow-xl group-hover:block">
                            {formatINRShort(point.collected)}
                          </span>
                        </div>
                      </div>
                      <span className="mt-2 block truncate text-[8px] uppercase tracking-[0.08em] text-slate-600">
                        {point.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2 border-t border-white/[0.06] pt-3 sm:grid-cols-4">
            <Stat label="Collected" value={formatINR(collectedTotal)} accent="text-paid" />
            <Stat label="Open from period" value={formatINR(openTotal)} accent="text-due" />
            <Stat label="Collection rate" value={formatPercent(rate)} accent="text-slate-200" />
            <Stat label="Peak billing" value={peak?.label ?? '—'} accent="text-brass-200" muted />
          </div>
        </div>
      )}
    </Card>
  );
}

function Stat({
  label,
  value,
  accent,
  muted = false,
}: {
  label: string;
  value: string;
  accent: string;
  muted?: boolean;
}) {
  return (
    <div className="min-w-0">
      <p className="flex items-center gap-1 text-[8px] uppercase tracking-[0.16em] text-slate-600">
        {muted ? <TrendingUp className="h-2.5 w-2.5" /> : null}
        {label}
      </p>
      <p className={cn('tabular mt-1 truncate text-[11px] font-semibold', accent)}>{value}</p>
    </div>
  );
}
