import Link from 'next/link';
import { ArrowUpRight, Hourglass } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/card';
import type { AgingBucket } from '@/lib/analytics';
import { formatINR, formatINRShort, formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

const colors = ['#e2b664', '#fbbf24', '#7dd3fc', '#fb7185'];

export function AgingPanel({ buckets }: { buckets: AgingBucket[] }) {
  const total = buckets.reduce((sum, bucket) => sum + bucket.amount, 0);
  const count = buckets.reduce((sum, bucket) => sum + bucket.count, 0);

  let cursor = 0;
  const segments = buckets.map((bucket, index) => {
    const share = total > 0 ? (bucket.amount / total) * 100 : 0;
    const segment = `${colors[index]} ${cursor}% ${cursor + share}%`;
    cursor += share;
    return segment;
  });

  return (
    <Card className="flex h-full flex-col p-4 sm:p-5">
      <CardHeader
        title="Outstanding ageing"
        description="Age of issued invoices, measured from the recorded invoice date."
        action={
          <Link
            href="/receivables"
            className="inline-flex items-center gap-1 text-[10px] text-brass-300/80 transition-colors hover:text-brass-200"
          >
            Open
            <ArrowUpRight className="h-3 w-3" />
          </Link>
        }
      />

      <div className="mt-5 flex flex-1 flex-col items-center gap-6 sm:flex-row">
        <div
          className="relative grid h-36 w-36 shrink-0 place-items-center rounded-full"
          role="img"
          aria-label={`Outstanding ageing total ${formatINR(total)}`}
          style={{
            background:
              total > 0
                ? `conic-gradient(${segments.join(', ')})`
                : 'conic-gradient(rgba(255,255,255,0.06) 0deg 360deg)',
          }}
        >
          <div className="grid h-[7.1rem] w-[7.1rem] place-items-center rounded-full bg-ink-900 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
            <div className="text-center">
              <p className="tabular text-lg font-semibold text-slate-50">{formatINRShort(total)}</p>
              <p className="mt-0.5 text-[8px] uppercase tracking-[0.18em] text-slate-600">Open</p>
              <p className="mt-1 flex items-center justify-center gap-1 text-[9px] text-slate-500">
                <Hourglass className="h-2.5 w-2.5" /> {formatNumber(count)} invoices
              </p>
            </div>
          </div>
        </div>

        <div className="w-full min-w-0 flex-1 space-y-2.5">
          {buckets.map((bucket, index) => (
            <Link
              key={bucket.key}
              href="/receivables"
              className="group flex items-center gap-2.5 rounded-lg px-1 py-0.5 transition-colors hover:bg-white/[0.025]"
            >
              <span
                className="h-2 w-2 shrink-0 rounded-sm"
                style={{ backgroundColor: colors[index] }}
              />
              <span className="min-w-0 flex-1 truncate text-[11px] text-slate-400 group-hover:text-slate-200">
                {bucket.label}
              </span>
              <span className="tabular text-[10px] text-slate-600">{formatNumber(bucket.count)}</span>
              <span className="tabular w-20 text-right text-[11px] font-medium text-slate-300">
                {formatINR(bucket.amount)}
              </span>
            </Link>
          ))}
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between border-t border-white/[0.06] pt-3">
        <span className="text-[9px] uppercase tracking-[0.16em] text-slate-600">Total receivable</span>
        <span className={cn('tabular text-sm font-semibold', total > 0 ? 'text-due' : 'text-paid')}>
          {formatINR(total)}
        </span>
      </div>
    </Card>
  );
}
