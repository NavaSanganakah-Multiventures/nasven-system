'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useMemo } from 'react';
import {
  BookOpenCheck,
  ChevronRight,
  Hourglass,
  LayoutDashboard,
  LogOut,
  ReceiptText,
  ShieldCheck,
  X,
} from 'lucide-react';
import { BrandMark } from './brand-mark';
import { ApiStatus } from './api-status';
import { useAuth } from '@/lib/auth-context';
import { useInvoices } from '@/lib/invoices-context';
import { computeMetrics } from '@/lib/analytics';
import { initials, shortId } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useToast } from './toast';

const navItems = [
  { href: '/', label: 'Overview', caption: 'Financial command', icon: LayoutDashboard },
  { href: '/invoices', label: 'Invoices', caption: 'GST register', icon: ReceiptText },
  { href: '/receivables', label: 'Receivables', caption: 'Outstanding ledger', icon: Hourglass },
];

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const { invoices } = useInvoices();
  const { toast } = useToast();
  const metrics = useMemo(() => computeMetrics(invoices), [invoices]);

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/';
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const counts: Record<string, number> = {
    '/invoices': invoices.length,
    '/receivables': metrics.outstandingCount,
  };

  async function handleLogout() {
    await logout();
    toast({ title: 'Signed out', description: 'Your local session has been cleared.', tone: 'info' });
    onNavigate?.();
    router.replace('/login');
  }

  return (
    <aside className="flex h-full w-[272px] shrink-0 flex-col border-r border-white/[0.06] bg-ink-950/70 backdrop-blur-xl">
      <div className="flex items-start justify-between gap-3 border-b border-white/[0.06] px-5 py-5">
        <Link href="/" onClick={onNavigate} className="flex min-w-0 items-center gap-3">
          <BrandMark size={40} />
          <span className="min-w-0">
            <span className="block text-[10px] font-semibold uppercase tracking-[0.32em] text-brass-400/85">
              Nasven
            </span>
            <span className="block truncate text-lg font-semibold tracking-tight text-slate-50">
              Books
            </span>
            <span className="block truncate text-[10px] tracking-wide text-slate-600">
              Finance &amp; GST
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

      <div className="flex-1 overflow-y-auto px-3 py-5 scrollbar-thin">
        <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.24em] text-slate-600">
          Workspace
        </p>
        <nav className="space-y-1" aria-label="Primary navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            const count = counts[item.href];
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'group relative flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors',
                  active
                    ? 'bg-gradient-to-r from-brass-400/[0.12] to-transparent text-slate-50'
                    : 'text-slate-400 hover:bg-white/[0.035] hover:text-slate-100'
                )}
              >
                {active ? (
                  <span className="absolute inset-y-2 left-0 w-[2px] rounded-full bg-brass-400" aria-hidden="true" />
                ) : null}
                <span
                  className={cn(
                    'grid h-8 w-8 shrink-0 place-items-center rounded-lg border transition-colors',
                    active
                      ? 'border-brass-400/25 bg-brass-400/10 text-brass-300'
                      : 'border-white/[0.06] bg-white/[0.02] text-slate-500 group-hover:text-slate-300'
                  )}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{item.label}</span>
                  <span className="block truncate text-[10px] text-slate-600">{item.caption}</span>
                </span>
                {count !== undefined ? (
                  <span className="tabular text-[11px] text-slate-600">{count}</span>
                ) : (
                  <ChevronRight className="h-3.5 w-3.5 text-slate-700 transition-transform group-hover:translate-x-0.5" />
                )}
              </Link>
            );
          })}
        </nav>

        <div className="mt-6 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
          <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
            <ShieldCheck className="h-3.5 w-3.5 text-brass-400/80" />
            Ledger policy
          </div>
          <ul className="mt-3 space-y-2 text-[11px] leading-relaxed text-slate-500">
            <li className="flex items-start gap-2">
              <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-brass-400/60" />
              GST computed at 18% by the Books engine.
            </li>
            <li className="flex items-start gap-2">
              <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-brass-400/60" />
              Deletions are soft, preserving audit history.
            </li>
            <li className="flex items-start gap-2">
              <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-brass-400/60" />
              Every record is isolated to your organization.
            </li>
          </ul>
        </div>

        <div className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-white/[0.06] px-3 py-2">
          <span className="flex items-center gap-2 text-[11px] text-slate-500">
            <BookOpenCheck className="h-3.5 w-3.5 text-slate-600" />
            Sovereign ledger
          </span>
          <ApiStatus compact />
        </div>
      </div>

      <div className="border-t border-white/[0.06] p-3">
        <div className="flex items-center gap-3 rounded-xl px-2 py-2">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-brass-400/20 bg-brass-400/10 text-xs font-semibold text-brass-200">
            {initials(user?.email?.split('@')[0] || user?.role || 'NA')}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-slate-200">{user?.email}</p>
            <p className="truncate text-[10px] text-slate-600">
              {user?.role} · {shortId(user?.orgId || '')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="rounded-lg p-1.5 text-slate-600 transition-colors hover:bg-danger/10 hover:text-danger"
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
        <p className="px-2 pt-1 text-[9px] leading-relaxed text-slate-700">
          CIN {shortId('U62011MP2026OPC087708')} · NASVEN Books v1.0
        </p>
      </div>
    </aside>
  );
}
