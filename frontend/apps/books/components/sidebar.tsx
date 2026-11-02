'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useMemo } from 'react';
import { Building2, Search, ShieldCheck, X } from 'lucide-react';
import { BrandMark } from '@/components/brand-mark';
import { ApiStatus } from '@/components/api-status';
import { NAV_GROUPS, activeNavItem } from '@/components/nav-config';
import { useAuth } from '@/lib/auth-context';
import { useInvoices } from '@/lib/invoices-context';
import { buildCustomerSummaries, computeMetrics } from '@/lib/analytics';
import { LEGAL_NAME } from '@/lib/constants';
import { cn } from '@/lib/utils';

export function Sidebar({
  onNavigate,
  onOpenSearch,
}: {
  onNavigate?: () => void;
  onOpenSearch: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const { invoices } = useInvoices();
  const metrics = useMemo(() => computeMetrics(invoices), [invoices]);
  const customers = useMemo(() => buildCustomerSummaries(invoices), [invoices]);
  const activeHref = activeNavItem(pathname)?.href;

  const counts: Record<string, number> = {
    '/invoices': invoices.length,
    '/customers': customers.length,
    '/payments': metrics.paidCount,
    '/receivables': metrics.outstandingCount,
  };

  async function handleLogout() {
    await logout();
    onNavigate?.();
    router.replace('/login');
  }

  return (
    <aside className="flex h-full w-[278px] shrink-0 flex-col border-r border-white/[0.06] bg-[#070d16]/95 backdrop-blur-xl">
      <div className="flex items-start justify-between gap-3 px-4 pb-4 pt-5">
        <Link href="/" onClick={onNavigate} className="flex min-w-0 items-center gap-2.5">
          <BrandMark size={38} />
          <span className="min-w-0">
            <span className="block text-[9px] font-semibold uppercase tracking-[0.32em] text-brass-400/85">
              Nasven
            </span>
            <span className="block truncate text-[17px] font-semibold leading-tight tracking-tight text-slate-50">
              Books
            </span>
            <span className="block truncate text-[9px] uppercase tracking-[0.12em] text-slate-600">
              Finance OS
            </span>
          </span>
        </Link>
        {onNavigate ? (
          <button
            type="button"
            onClick={onNavigate}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-white/5 hover:text-slate-200 lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      <div className="px-3">
        <div className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-3">
          <div className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-brass-400/20 bg-brass-400/10 text-brass-200">
              <Building2 className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[11px] font-medium text-slate-200" title={LEGAL_NAME}>
                Navasanganakah Multiventures
              </p>
              <p className="mt-0.5 flex items-center gap-1 text-[9px] uppercase tracking-[0.12em] text-slate-600">
                <ShieldCheck className="h-2.5 w-2.5 text-brass-400/60" />
                {user?.role ?? 'MEMBER'} · Active organisation
              </p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            onOpenSearch();
            onNavigate?.();
          }}
          className="mt-2.5 flex w-full items-center gap-2.5 rounded-xl border border-white/[0.07] bg-ink-950/40 px-3 py-2.5 text-left text-slate-500 transition-colors hover:border-brass-400/20 hover:bg-white/[0.035] hover:text-slate-300"
        >
          <Search className="h-3.5 w-3.5" />
          <span className="flex-1 text-[11px]">Search workspace</span>
          <kbd className="rounded border border-white/[0.08] bg-white/[0.03] px-1.5 py-0.5 font-mono text-[9px] text-slate-600">
            ⌘K
          </kbd>
        </button>
      </div>

      <div className="mt-3 flex-1 overflow-y-auto px-3 pb-4 scrollbar-thin">
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="mb-4">
            <p className="mb-1.5 px-2.5 text-[9px] font-semibold uppercase tracking-[0.22em] text-slate-600">
              {group.label}
            </p>
            <nav className="space-y-0.5" aria-label={`${group.label} navigation`}>
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeHref === item.href;
                const count = counts[item.href];
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'group relative flex items-center gap-2.5 rounded-lg px-2.5 py-2 transition-colors',
                      active
                        ? 'bg-white/[0.055] text-slate-50'
                        : 'text-slate-500 hover:bg-white/[0.03] hover:text-slate-200'
                    )}
                  >
                    {active ? (
                      <span
                        className="absolute inset-y-2 left-0 w-[2px] rounded-full bg-brass-400"
                        aria-hidden="true"
                      />
                    ) : null}
                    <Icon
                      className={cn(
                        'h-4 w-4 shrink-0 transition-colors',
                        active ? 'text-brass-300' : 'text-slate-600 group-hover:text-slate-400'
                      )}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12px] font-medium">{item.label}</span>
                      <span className="block truncate text-[9px] text-slate-700">{item.caption}</span>
                    </span>
                    {count !== undefined && count > 0 ? (
                      <span
                        className={cn(
                          'tabular min-w-5 rounded-full border px-1.5 py-0.5 text-center text-[9px]',
                          active
                            ? 'border-brass-400/20 bg-brass-400/10 text-brass-200'
                            : 'border-white/[0.06] bg-white/[0.02] text-slate-600'
                        )}
                      >
                        {count}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </nav>
          </div>
        ))}

        <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[9px] font-semibold uppercase tracking-[0.18em] text-slate-600">
              Core connection
            </span>
            <ApiStatus compact />
          </div>
          <p className="mt-2 text-[9px] leading-relaxed text-slate-700">
            Live ledger · GST 18% · Soft-delete audit policy
          </p>
        </div>
      </div>

      <div className="border-t border-white/[0.06] p-3">
        <div className="group flex items-center gap-2.5 rounded-lg px-1 py-1.5">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-brass-400/20 bg-brass-400/10 text-[10px] font-semibold text-brass-200">
            {user?.email?.slice(0, 2).toUpperCase() ?? 'NA'}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11px] font-medium text-slate-300">{user?.email}</p>
            <p className="truncate text-[9px] text-slate-600">{user?.role} · {user?.orgId?.slice(-4)}</p>
          </div>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="rounded-md px-1.5 py-1 text-[9px] uppercase tracking-[0.12em] text-slate-700 transition-colors hover:bg-white/[0.04] hover:text-slate-400"
          >
            Exit
          </button>
        </div>
        <p className="px-1 pt-1 text-[8px] uppercase tracking-[0.14em] text-slate-800">
          NASVEN Books v2.0 · U62011MP2026OPC087708
        </p>
      </div>
    </aside>
  );
}
