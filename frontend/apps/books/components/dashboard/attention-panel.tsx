import Link from 'next/link';
import { AlertTriangle, ArrowUpRight, CheckCircle2, FileClock, Info, Inbox } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/card';
import type { AttentionItem, AttentionTone } from '@/lib/reporting';
import { cn } from '@/lib/utils';

const toneStyles: Record<AttentionTone, { row: string; icon: string; value: string }> = {
  danger: { row: 'border-danger/20 bg-danger/[0.05]', icon: 'text-danger', value: 'text-danger' },
  warning: { row: 'border-due/20 bg-due/[0.05]', icon: 'text-due', value: 'text-due' },
  info: { row: 'border-issued/20 bg-issued/[0.05]', icon: 'text-issued', value: 'text-issued' },
  neutral: { row: 'border-white/[0.07] bg-white/[0.025]', icon: 'text-slate-400', value: 'text-slate-300' },
};

const toneIcons = {
  danger: AlertTriangle,
  warning: FileClock,
  info: Info,
  neutral: Inbox,
};

export function AttentionPanel({ items }: { items: AttentionItem[] }) {
  return (
    <Card className="flex h-full flex-col p-4 sm:p-5">
      <CardHeader
        title="Needs attention"
        description="Open items derived from the live invoice ledger."
        action={
          <Link
            href="/reports"
            className="inline-flex items-center gap-1 text-[10px] text-brass-300/80 transition-colors hover:text-brass-200"
          >
            Reports
            <ArrowUpRight className="h-3 w-3" />
          </Link>
        }
      />

      {items.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center px-4 py-10 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-full border border-paid/20 bg-paid/10">
            <CheckCircle2 className="h-5 w-5 text-paid" />
          </span>
          <p className="mt-3 text-sm font-medium text-slate-200">The ledger is clear</p>
          <p className="mt-1 max-w-xs text-[11px] leading-relaxed text-slate-600">
            No overdue invoices, draft records or open balances need attention right now.
          </p>
        </div>
      ) : (
        <div className="mt-5 space-y-2">
          {items.map((item) => {
            const styles = toneStyles[item.tone];
            const Icon = toneIcons[item.tone];
            return (
              <Link
                key={item.key}
                href={item.href}
                className={cn(
                  'group flex items-start gap-3 rounded-xl border px-3.5 py-3 transition-colors hover:border-white/[0.16]',
                  styles.row
                )}
              >
                <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-white/[0.07] bg-ink-950/40">
                  <Icon className={cn('h-3.5 w-3.5', styles.icon)} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="truncate text-xs font-medium text-slate-200">{item.label}</span>
                    <span className={cn('tabular shrink-0 text-[11px] font-semibold', styles.value)}>
                      {item.value}
                    </span>
                  </span>
                  <span className="mt-0.5 block text-[10px] leading-relaxed text-slate-600">
                    {item.description}
                  </span>
                </span>
                <ArrowUpRight className="mt-1 h-3 w-3 shrink-0 text-slate-700 transition-colors group-hover:text-slate-400" />
              </Link>
            );
          })}
        </div>
      )}

      <p className="mt-auto pt-4 text-[9px] leading-relaxed text-slate-700">
        Ageing is measured from the invoice date stored by the Books API. No payment timestamp is
        inferred.
      </p>
    </Card>
  );
}
