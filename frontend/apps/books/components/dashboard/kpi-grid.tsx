import type { LucideIcon } from 'lucide-react';
import { BadgeCheck, FileClock, Landmark, ReceiptText } from 'lucide-react';
import { Card } from '@/components/ui/card';
import type { InvoiceMetrics } from '@/lib/analytics';
import { formatINR, formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

interface Kpi {
  label: string;
  value: string;
  caption: string;
  icon: LucideIcon;
  tone: string;
}

export function KpiGrid({ metrics }: { metrics: InvoiceMetrics }) {
  const items: Kpi[] = [
    {
      label: 'Billed value',
      value: formatINR(metrics.billed),
      caption: `${formatNumber(metrics.billedCount)} issued or paid`,
      icon: ReceiptText,
      tone: 'text-brass-300 bg-brass-400/10 border-brass-400/20',
    },
    {
      label: 'Collected',
      value: formatINR(metrics.collected),
      caption: `${formatNumber(metrics.paidCount)} paid invoices`,
      icon: BadgeCheck,
      tone: 'text-paid bg-paid/10 border-paid/20',
    },
    {
      label: 'GST accrued',
      value: formatINR(metrics.tax),
      caption: 'On billed invoices at 18%',
      icon: Landmark,
      tone: 'text-issued bg-issued/10 border-issued/20',
    },
    {
      label: 'Draft value',
      value: formatINR(metrics.draft),
      caption: `${formatNumber(metrics.draftCount)} draft invoices`,
      icon: FileClock,
      tone: 'text-slate-300 bg-white/[0.04] border-white/10',
    },
  ];

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <Card key={item.label} className="surface-hover p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-slate-500">
                  {item.label}
                </p>
                <p className="tabular mt-2 truncate text-xl font-semibold tracking-tight text-slate-50 sm:text-2xl">
                  {item.value}
                </p>
                <p className="mt-1.5 text-[11px] text-slate-600">{item.caption}</p>
              </div>
              <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-lg border', item.tone)}>
                <Icon className="h-4 w-4" />
              </span>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
