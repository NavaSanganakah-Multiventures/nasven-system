'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowUpRight, Bell, CheckCircle2, FileClock, Inbox, Info } from 'lucide-react';
import { useInvoices } from '@/lib/invoices-context';
import { buildAttentionItems, type AttentionTone } from '@/lib/reporting';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';

const toneStyles: Record<AttentionTone, { wrap: string; icon: string }> = {
  danger: { wrap: 'border-danger/20 bg-danger/[0.06]', icon: 'text-danger' },
  warning: { wrap: 'border-due/20 bg-due/[0.06]', icon: 'text-due' },
  info: { wrap: 'border-issued/20 bg-issued/[0.06]', icon: 'text-issued' },
  neutral: { wrap: 'border-white/[0.07] bg-white/[0.025]', icon: 'text-slate-400' },
};

const toneIcons = {
  danger: AlertTriangle,
  warning: FileClock,
  info: Info,
  neutral: Inbox,
};

export function NotificationMenu() {
  const { invoices, lastUpdated } = useInvoices();
  const [open, setOpen] = useState(false);
  const items = useMemo(() => buildAttentionItems(invoices), [invoices]);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="relative grid h-9 w-9 place-items-center rounded-lg border border-transparent text-slate-500 transition-colors hover:border-white/[0.07] hover:bg-white/[0.04] hover:text-slate-200"
        aria-label="Notifications"
        aria-expanded={open}
      >
        <Bell className="h-4 w-4" />
        {items.length > 0 ? (
          <span className="absolute right-1.5 top-1.5 grid h-3.5 min-w-3.5 place-items-center rounded-full bg-brass-400 px-0.5 text-[8px] font-bold text-ink-950">
            {items.length}
          </span>
        ) : null}
      </button>

      {open ? (
        <>
          <button
            type="button"
            className="fixed inset-0 z-40 cursor-default"
            onClick={() => setOpen(false)}
            aria-label="Close notifications"
          />
          <div className="animate-scale absolute right-0 top-12 z-50 w-[min(360px,calc(100vw-2rem))] overflow-hidden rounded-xl border border-white/[0.09] bg-ink-900/95 shadow-[0_30px_80px_-24px_rgba(0,0,0,0.9)] backdrop-blur-xl">
            <div className="flex items-start justify-between gap-3 border-b border-white/[0.07] px-4 py-3.5">
              <div>
                <p className="text-xs font-semibold text-slate-100">Ledger alerts</p>
                <p className="mt-0.5 text-[10px] text-slate-600">
                  {lastUpdated ? `Synced ${formatDateTime(lastUpdated)}` : 'Live from the Books API'}
                </p>
              </div>
              <span className="rounded-full border border-brass-400/20 bg-brass-400/10 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.12em] text-brass-300">
                Live
              </span>
            </div>

            <div className="max-h-[360px] overflow-y-auto p-2 scrollbar-thin">
              {items.length === 0 ? (
                <div className="flex flex-col items-center px-5 py-10 text-center">
                  <span className="grid h-11 w-11 place-items-center rounded-full border border-paid/20 bg-paid/10">
                    <CheckCircle2 className="h-5 w-5 text-paid" />
                  </span>
                  <p className="mt-3 text-xs font-medium text-slate-200">All clear</p>
                  <p className="mt-1 text-[10px] leading-relaxed text-slate-600">
                    No overdue balances, drafts or open items need attention.
                  </p>
                </div>
              ) : (
                items.map((item) => {
                  const styles = toneStyles[item.tone];
                  const Icon = toneIcons[item.tone];
                  return (
                    <Link
                      key={item.key}
                      href={item.href}
                      onClick={() => setOpen(false)}
                      className={cn(
                        'group mb-1.5 flex items-start gap-3 rounded-lg border px-3 py-2.5 transition-colors last:mb-0 hover:border-white/[0.14]',
                        styles.wrap
                      )}
                    >
                      <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', styles.icon)} />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-2">
                          <span className="truncate text-[11px] font-medium text-slate-200">
                            {item.label}
                          </span>
                          <span className="tabular shrink-0 text-[10px] text-slate-400">
                            {item.value}
                          </span>
                        </span>
                        <span className="mt-0.5 block text-[10px] leading-relaxed text-slate-600">
                          {item.description}
                        </span>
                      </span>
                      <ArrowUpRight className="mt-0.5 h-3 w-3 shrink-0 text-slate-700 transition-colors group-hover:text-slate-400" />
                    </Link>
                  );
                })
              )}
            </div>

            <Link
              href="/reports"
              onClick={() => setOpen(false)}
              className="flex items-center justify-between border-t border-white/[0.07] px-4 py-2.5 text-[10px] text-slate-500 transition-colors hover:bg-white/[0.03] hover:text-slate-300"
            >
              Open financial reports
              <ArrowUpRight className="h-3 w-3" />
            </Link>
          </div>
        </>
      ) : null}
    </div>
  );
}
