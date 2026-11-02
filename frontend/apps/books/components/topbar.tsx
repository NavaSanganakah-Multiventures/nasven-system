'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { Menu, Plus, Search } from 'lucide-react';
import { ApiStatus } from './api-status';
import { BrandMark } from './brand-mark';
import { buttonStyles } from './ui/button';
import { cn } from '@/lib/utils';

function titleFor(pathname: string): { eyebrow: string; title: string } {
  if (pathname === '/') return { eyebrow: 'Books', title: 'Overview' };
  if (pathname === '/invoices/new') return { eyebrow: 'Invoices', title: 'New invoice' };
  if (pathname.startsWith('/invoices/')) return { eyebrow: 'Invoices', title: 'Invoice detail' };
  if (pathname.startsWith('/invoices')) return { eyebrow: 'Books', title: 'Invoice register' };
  if (pathname.startsWith('/receivables')) return { eyebrow: 'Books', title: 'Receivables' };
  return { eyebrow: 'Books', title: 'Ledger' };
}

export function Topbar({ onMenu }: { onMenu: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const { eyebrow, title } = titleFor(pathname);

  function submitSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = query.trim();
    router.push(value ? `/invoices?q=${encodeURIComponent(value)}` : '/invoices');
  }

  return (
    <header className="print-hide sticky top-0 z-30 flex h-16 shrink-0 items-center gap-3 border-b border-white/[0.06] bg-ink-950/75 px-4 backdrop-blur-xl sm:px-6">
      <button
        type="button"
        onClick={onMenu}
        className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-white/5 hover:text-slate-100 lg:hidden"
        aria-label="Open navigation"
      >
        <Menu className="h-5 w-5" />
      </button>

      <Link href="/" className="flex items-center gap-2 lg:hidden">
        <BrandMark size={28} />
        <span className="text-sm font-semibold tracking-tight text-slate-100">Books</span>
      </Link>

      <div className="hidden min-w-0 items-center gap-2 text-xs text-slate-600 lg:flex">
        <span className="uppercase tracking-[0.2em] text-slate-600">{eyebrow}</span>
        <span className="text-slate-700">/</span>
        <span className="truncate font-medium text-slate-300">{title}</span>
      </div>

      <form onSubmit={submitSearch} className="ml-auto hidden w-full max-w-xs md:block">
        <label className="relative block">
          <span className="sr-only">Search invoices</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-600" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search invoices…"
            className="h-9 w-full rounded-lg border border-white/[0.08] bg-white/[0.025] pl-9 pr-3 text-xs text-slate-200 placeholder:text-slate-600 transition-colors focus:border-brass-400/40 focus:bg-white/[0.04] focus:outline-none focus:ring-2 focus:ring-brass-400/10"
          />
        </label>
      </form>

      <div className={cn('flex items-center gap-2', 'ml-auto md:ml-0')}>
        <div className="hidden sm:block">
          <ApiStatus />
        </div>
        <Link href="/invoices/new" className={buttonStyles({ variant: 'primary', size: 'sm' })}>
          <Plus className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">New invoice</span>
          <span className="sm:hidden">New</span>
        </Link>
      </div>
    </header>
  );
}
