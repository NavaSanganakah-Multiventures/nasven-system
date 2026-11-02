'use client';

import { BarChart3 } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import type { MonthlyPoint } from '@/lib/analytics';
import { formatINR, formatINRShort } from '@/lib/format';

export function RevenueChart({ series }: { series: MonthlyPoint[] }) {
  const max = Math.max(1, ...series.map((point) => Math.max(point.billed, point.collected)));
  const hasActivity = series.some((point) => point.billed > 0 || point.collected > 0);

  return (
    <Card className="p-5 sm:p-6">
      <CardHeader
        title="Billed vs collected"
        description="Rolling six-month position from live invoice records."
        action={
          <div className="flex items-center gap-3 text-[10px] text-slate-500">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-sm bg-brass-400" /> Billed
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-sm bg-paid" /> Collected
            </span>
          </div>
        }
      />

      {!hasActivity ? (
        <EmptyState
          icon={BarChart3}
          title="No billing activity yet"
          description="Once invoices are issued or paid, the monthly billing movement will appear here."
          className="py-10"
        />
      ) : (
        <div className="mt-7">
          <div className="flex h-48 items-end justify-between gap-3 border-b border-white/[0.06] pb-2">
            {series.map((point) => {
              const billedHeight = Math.max(point.billed > 0 ? 4 : 0, (point.billed / max) * 100);
              const collectedHeight = Math.max(
                point.collected > 0 ? 4 : 0,
                (point.collected / max) * 100
              );
              return (
                <div
                  key={point.key}
                  className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2"
                  aria-label={`${point.label}: billed ${formatINR(point.billed)}, collected ${formatINR(
                    point.collected
                  )}`}
                >
                  <div className="flex h-full w-full items-end justify-center gap-1.5">
                    <div
                      className="group relative w-2.5 rounded-t-[3px] bg-gradient-to-t from-brass-600/70 to-brass-300 sm:w-3.5"
                      style={{ height: `${billedHeight}%` }}
                      title={`Billed ${formatINR(point.billed)}`}
                    >
                      <span className="pointer-events-none absolute -top-6 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded border border-white/10 bg-ink-900 px-1.5 py-0.5 text-[9px] text-slate-300 group-hover:block">
                        {formatINRShort(point.billed)}
                      </span>
                    </div>
                    <div
                      className="group relative w-2.5 rounded-t-[3px] bg-gradient-to-t from-emerald-600/70 to-paid sm:w-3.5"
                      style={{ height: `${collectedHeight}%` }}
                      title={`Collected ${formatINR(point.collected)}`}
                    >
                      <span className="pointer-events-none absolute -top-6 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded border border-white/10 bg-ink-900 px-1.5 py-0.5 text-[9px] text-slate-300 group-hover:block">
                        {formatINRShort(point.collected)}
                      </span>
                    </div>
                  </div>
                  <span className="text-[10px] uppercase tracking-[0.12em] text-slate-600">{point.label}</span>
                </div>
              );
            })}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-white/[0.05] bg-white/[0.02] px-3 py-2">
              <p className="text-[9px] uppercase tracking-[0.16em] text-slate-600">Peak month</p>
              <p className="mt-0.5 text-xs font-medium text-slate-300">
                {series.reduce((best, point) => (point.billed > best.billed ? point : best), series[0])?.label ?? '—'}
              </p>
            </div>
            <div className="rounded-lg border border-white/[0.05] bg-white/[0.02] px-3 py-2">
              <p className="text-[9px] uppercase tracking-[0.16em] text-slate-600">Six-month billed</p>
              <p className="tabular mt-0.5 text-xs font-medium text-slate-300">
                {formatINR(series.reduce((sum, point) => sum + point.billed, 0))}
              </p>
            </div>
            <div className="hidden rounded-lg border border-white/[0.05] bg-white/[0.02] px-3 py-2 sm:block">
              <p className="text-[9px] uppercase tracking-[0.16em] text-slate-600">Six-month collected</p>
              <p className="tabular mt-0.5 text-xs font-medium text-paid/90">
                {formatINR(series.reduce((sum, point) => sum + point.collected, 0))}
              </p>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}
