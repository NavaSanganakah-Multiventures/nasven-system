import Link from 'next/link';
import { ArrowUpRight, Hourglass } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/card';
import type { AgingBucket } from '@/lib/analytics';
import { formatINR, formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

const colors = ['bg-brass-400', 'bg-due', 'bg-issued', 'bg-danger'];

export function AgingPanel({ buckets }: { buckets: AgingBucket[] }) {
  const total = buckets.reduce((sum, bucket) => sum + bucket.amount, 0);
  const count = buckets.reduce((sum, bucket) => sum + bucket.count, 0);

  return (
    <Card className="flex h-full flex-col p-5 sm:p-6">
      <CardHeader
        title="Outstanding ageing"
        description="Age of issued invoices, measured from the recorded invoice date."
        action={
          <Link
            href="/receivables"
            className="inline-flex items-center gap-1 text-[11px] text-brass-300/80 transition-colors hover:text-brass-200"
          >
            Open
            <ArrowUpRight className="h-3 w-3" />
          </Link>
        }
      />

      <div className="mt-6 flex h-2.5 overflow-hidden rounded-full bg-white/[0.05]" aria-hidden="true">
        {total > 0
          ? buckets.map((bucket, index) => (
              <div
                key={bucket.key}
                className={cn(colors[index], 'h-full transition-all')}
                style={{ width: `${(bucket.amount / total) * 100}%` }}
              />
            ))
          : null}
      </div>

      <div className="mt-5 space-y-3">
        {buckets.map((bucket, index) => (
          <div key={bucket.key} className="flex items-center gap-3">
            <span className={cn('h-2 w-2 shrink-0 rounded-sm', colors[index])} />
            <span className="min-w-0 flex-1 truncate text-xs text-slate-400">{bucket.label}</span>
            <span className="tabular text-[11px] text-slate-600">{formatNumber(bucket.count)}</span>
            <span className="tabular w-24 text-right text-xs font-medium text-slate-300">
              {formatINR(bucket.amount)}
            </span>
          </div>
        ))}
      </div>

      <div className="mt-auto flex items-center justify-between border-t border-white/[0.06] pt-4">
        <span className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.16em] text-slate-600">
          <Hourglass className="h-3 w-3" /> {formatNumber(count)} outstanding
        </span>
        <span className="tabular text-sm font-semibold text-slate-200">{formatINR(total)}</span>
      </div>
    </Card>
  );
}
