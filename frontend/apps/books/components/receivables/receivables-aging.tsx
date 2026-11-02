import { Hourglass } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/card';
import type { AgingBucket } from '@/lib/analytics';
import { formatINR, formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

const colors = ['bg-brass-400', 'bg-due', 'bg-issued', 'bg-danger'];

export function ReceivablesAging({ buckets, total }: { buckets: AgingBucket[]; total: number }) {
  return (
    <Card className="flex h-full flex-col p-5 sm:p-6">
      <CardHeader
        title="Ageing ladder"
        description="Where the outstanding balance sits, measured from the recorded invoice date."
        action={
          <span className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.14em] text-slate-600">
            <Hourglass className="h-3 w-3" />
            {formatNumber(buckets.reduce((sum, bucket) => sum + bucket.count, 0))}
          </span>
        }
      />

      <div className="mt-6 space-y-4">
        {buckets.map((bucket, index) => {
          const share = total > 0 ? bucket.amount / total : 0;
          return (
            <div key={bucket.key}>
              <div className="flex items-baseline justify-between gap-3">
                <span className="flex items-center gap-2 text-xs text-slate-400">
                  <span className={cn('h-2 w-2 shrink-0 rounded-sm', colors[index])} aria-hidden="true" />
                  {bucket.label}
                </span>
                <span className="tabular text-xs font-medium text-slate-300">
                  {formatINR(bucket.amount)}
                </span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.05]">
                <div
                  className={cn('h-full rounded-full transition-[width] duration-500', colors[index])}
                  style={{ width: `${Math.min(100, Math.max(0, share * 100))}%` }}
                />
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-3 text-[10px] text-slate-600">
                <span>
                  {formatNumber(bucket.count)} {bucket.count === 1 ? 'invoice' : 'invoices'}
                </span>
                <span>{Math.round(share * 100)}% of exposure</span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-auto flex items-center justify-between border-t border-white/[0.06] pt-4">
        <span className="text-[10px] uppercase tracking-[0.16em] text-slate-600">Total exposure</span>
        <span className="tabular text-sm font-semibold text-slate-200">{formatINR(total)}</span>
      </div>
    </Card>
  );
}
