import type { LucideIcon } from 'lucide-react';
import { BadgeCheck, Hourglass, Landmark, ReceiptText } from 'lucide-react';
import { Card } from '@/components/ui/card';
import type { InvoiceMetrics, MonthlyPoint } from '@/lib/analytics';
import { formatINR, formatNumber, formatPercent } from '@/lib/format';
import { cn } from '@/lib/utils';

interface Metric {
  label: string;
  value: string;
  caption: string;
  icon: LucideIcon;
  tone: string;
  spark: number[];
  bar: string;
}

function Sparkline({ values, bar }: { values: number[]; bar: string }) {
  const max = Math.max(1, ...values);
  return (
    <div className="flex h-7 items-end gap-[3px]" aria-hidden="true">
      {values.map((value, index) => (
        <span
          key={index}
          className={cn('min-h-[2px] flex-1 rounded-sm opacity-70', bar)}
          style={{ height: `${Math.max(value > 0 ? 10 : 3, (value / max) * 100)}%` }}
        />
      ))}
    </div>
  );
}

export function KpiGrid({
  metrics,
  series,
  gstSpark,
  openSpark,
  periodLabel,
  overdueCount,
}: {
  metrics: InvoiceMetrics;
  series: MonthlyPoint[];
  gstSpark: number[];
  openSpark: number[];
  periodLabel: string;
  overdueCount: number;
}) {
  const items: Metric[] = [
    {
      label: 'Billed value',
      value: formatINR(metrics.billed),
      caption: `${formatNumber(metrics.billedCount)} issued or paid · ${periodLabel}`,
      icon: ReceiptText,
      tone: 'text-brass-300 bg-brass-400/10 border-brass-400/20',
      spark: series.map((point) => point.billed),
      bar: 'bg-brass-400',
    },
    {
      label: 'Collected',
      value: formatINR(metrics.collected),
      caption: `${formatPercent(metrics.collectionRate)} of billed value`,
      icon: BadgeCheck,
      tone: 'text-paid bg-paid/10 border-paid/20',
      spark: series.map((point) => point.collected),
      bar: 'bg-paid',
    },
    {
      label: 'Open balance',
      value: formatINR(metrics.outstanding),
      caption:
        overdueCount > 0
          ? `${formatNumber(overdueCount)} overdue · ${formatNumber(metrics.outstandingCount)} open`
          : `${formatNumber(metrics.outstandingCount)} open invoices`,
      icon: Hourglass,
      tone: 'text-due bg-due/10 border-due/20',
      spark: openSpark,
      bar: 'bg-due',
    },
    {
      label: 'GST accrued',
      value: formatINR(metrics.tax),
      caption: `18% GST on billed records · ${periodLabel}`,
      icon: Landmark,
      tone: 'text-issued bg-issued/10 border-issued/20',
      spark: gstSpark.length > 0 ? gstSpark : series.map((point) => point.collected * 0.18),
      bar: 'bg-issued',
    },
  ];

  return (
    <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <Card
            key={item.label}
            className="surface-hover group relative overflow-hidden p-4 sm:p-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[9px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                  {item.label}
                </p>
                <p className="tabular mt-2 truncate text-2xl font-semibold tracking-tight text-slate-50">
                  {item.value}
                </p>
                <p className="mt-1 truncate text-[10px] text-slate-600">{item.caption}</p>
              </div>
              <span
                className={cn(
                  'grid h-9 w-9 shrink-0 place-items-center rounded-lg border transition-transform group-hover:scale-105',
                  item.tone
                )}
              >
                <Icon className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-4 opacity-80 transition-opacity group-hover:opacity-100">
              <Sparkline values={item.spark} bar={item.bar} />
            </div>
            <span
              className={cn(
                'pointer-events-none absolute inset-x-0 bottom-0 h-px opacity-0 transition-opacity group-hover:opacity-100',
                item.bar
              )}
              aria-hidden="true"
            />
          </Card>
        );
      })}
    </div>
  );
}
