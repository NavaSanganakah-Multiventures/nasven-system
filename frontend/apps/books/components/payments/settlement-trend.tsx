import { TrendingUp } from 'lucide-react';
import { Card } from '@/components/ui/card';
import type { Invoice } from '@/lib/types';
import { buildMonthlySeries } from '@/lib/analytics';
import { formatINR, formatINRShort } from '@/lib/format';

export function SettlementTrend({ invoices }: { invoices: Invoice[] }) {
  const series = buildMonthlySeries(invoices, 6);
  const max = Math.max(1, ...series.map((point) => point.collected));
  const total = series.reduce((sum, point) => sum + point.collected, 0);
  const peak = series.reduce(
    (best, point) => (point.collected > best.collected ? point : best),
    series[0] ?? { label: '—', collected: 0 }
  );

  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-slate-600">
            Settlement trend
          </p>
          <p className="tabular mt-1 text-lg font-semibold text-slate-50">{formatINR(total)}</p>
          <p className="mt-0.5 text-[9px] text-slate-600">Last six months · invoice dates</p>
        </div>
        <span className="grid h-8 w-8 place-items-center rounded-lg border border-paid/20 bg-paid/10 text-paid">
          <TrendingUp className="h-3.5 w-3.5" />
        </span>
      </div>
      <div className="mt-4 flex h-14 items-end gap-1.5" aria-hidden="true">
        {series.map((point) => (
          <div key={point.key} className="group flex h-full min-w-0 flex-1 flex-col justify-end">
            <div
              className="w-full rounded-t-[2px] bg-gradient-to-t from-emerald-700/60 to-paid transition-opacity group-hover:opacity-100"
              style={{
                height: point.collected > 0 ? `${Math.max(6, (point.collected / max) * 100)}%` : '2px',
              }}
              title={`${point.label}: ${formatINR(point.collected)}`}
            />
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-1.5">
        {series.map((point) => (
          <span
            key={point.key}
            className="min-w-0 flex-1 truncate text-center text-[8px] uppercase tracking-[0.06em] text-slate-700"
          >
            {point.label}
          </span>
        ))}
      </div>
      <p className="mt-3 border-t border-white/[0.06] pt-2 text-[9px] leading-relaxed text-slate-700">
        Charted from invoices currently marked PAID. Peak {peak.label} · {formatINRShort(peak.collected)}.
      </p>
    </Card>
  );
}
