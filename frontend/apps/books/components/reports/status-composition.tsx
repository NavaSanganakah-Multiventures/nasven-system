import { Layers } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/card';
import { statusBreakdown } from '@/lib/analytics';
import type { Invoice } from '@/lib/types';
import { statusMeta } from '@/lib/constants';
import { formatINR, formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

export function StatusComposition({ invoices }: { invoices: Invoice[] }) {
  const rows = statusBreakdown(invoices);
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  const value = rows.reduce((sum, row) => sum + row.amount, 0);

  return (
    <Card className="flex h-full flex-col p-4 sm:p-5">
      <CardHeader
        title="Register composition"
        description="Every status represented in the selected period."
        action={<Layers className="h-4 w-4 text-slate-600" />}
      />

      <div className="mt-5 space-y-3">
        {rows.map((row) => {
          const share = total > 0 ? row.count / total : 0;
          const meta = statusMeta(row.status);
          return (
            <div key={row.status}>
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-[11px] text-slate-400">
                  <span className={cn('h-1.5 w-1.5 rounded-full', meta.dot)} />
                  {meta.label}
                </span>
                <span className="flex items-baseline gap-2">
                  <span className="tabular text-[10px] text-slate-600">{formatNumber(row.count)}</span>
                  <span className="tabular text-[11px] font-medium text-slate-300">
                    {formatINR(row.amount)}
                  </span>
                </span>
              </div>
              <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/[0.05]">
                <div
                  className={cn('h-full rounded-full transition-all', meta.dot)}
                  style={{ width: `${Math.max(share > 0 ? 3 : 0, share * 100)}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-auto flex items-center justify-between border-t border-white/[0.06] pt-3">
        <span className="text-[9px] uppercase tracking-[0.14em] text-slate-600">
          {formatNumber(total)} records
        </span>
        <span className="tabular text-[11px] font-semibold text-slate-200">{formatINR(value)}</span>
      </div>
    </Card>
  );
}
