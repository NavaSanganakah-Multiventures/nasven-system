'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, Plus, Search } from 'lucide-react';
import { BrandMark } from './brand-mark';
import { NotificationMenu } from './shell/notification-menu';
import { UserMenu } from './shell/user-menu';
import { OrgSwitcher } from './shell/org-switcher';
import { activeNavItem, navGroupFor } from './nav-config';
import { buttonStyles } from './ui/button';

export function Topbar({
  onMenu,
  onOpenSearch,
}: {
  onMenu: () => void;
  onOpenSearch: () => void;
}) {
  const pathname = usePathname();
  const active = activeNavItem(pathname);
  const group = navGroupFor(pathname);
  const title =
    pathname === '/invoices/new'
      ? 'New invoice'
      : pathname.startsWith('/invoices/')
        ? 'Invoice detail'
        : active?.label ?? 'Workspace';

  return (
    <header className="print-hide sticky top-0 z-30 flex h-16 shrink-0 items-center gap-2 border-b border-white/[0.06] bg-[#070d16]/85 px-3 backdrop-blur-xl sm:px-5">
      <button
        type="button"
        onClick={onMenu}
        className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-white/5 hover:text-slate-100 lg:hidden"
        aria-label="Open navigation"
      >
        <Menu className="h-5 w-5" />
      </button>

      <Link href="/" className="flex items-center gap-2 lg:hidden">
        <BrandMark size={26} />
        <span className="text-sm font-semibold tracking-tight text-slate-100">Books</span>
      </Link>

      <div className="hidden min-w-0 items-center gap-2 text-[11px] lg:flex">
        <span className="uppercase tracking-[0.18em] text-slate-700">{group}</span>
        <span className="text-slate-800">/</span>
        <span className="truncate font-medium text-slate-300">{title}</span>
      </div>

      <div className="ml-auto flex items-center gap-1.5">
        <button
          type="button"
          onClick={onOpenSearch}
          className="hidden h-9 items-center gap-2 rounded-lg border border-white/[0.08] bg-white/[0.025] px-3 text-[11px] text-slate-500 transition-colors hover:border-brass-400/25 hover:bg-white/[0.04] hover:text-slate-300 md:flex"
          aria-label="Search workspace"
        >
          <Search className="h-3.5 w-3.5" />
          <span className="hidden xl:inline">Search workspace</span>
          <kbd className="ml-3 rounded border border-white/[0.08] bg-white/[0.03] px-1.5 py-0.5 font-mono text-[9px] text-slate-600">
            ⌘K
          </kbd>
        </button>

        <button
          type="button"
          onClick={onOpenSearch}
          className="grid h-9 w-9 place-items-center rounded-lg text-slate-500 transition-colors hover:bg-white/[0.04] hover:text-slate-200 md:hidden"
          aria-label="Search workspace"
        >
          <Search className="h-4 w-4" />
        </button>

        <div className="hidden items-center gap-1.5 rounded-lg border border-white/[0.06] bg-white/[0.02] px-2.5 py-1.5 text-[9px] uppercase tracking-[0.14em] text-slate-600 lg:flex">
          <span className="h-1.5 w-1.5 rounded-full bg-brass-400/80" aria-hidden="true" />
          INR · GST
        </div>

        <OrgSwitcher />
        <NotificationMenu />
        <UserMenu onOpenSearch={onOpenSearch} />

        <Link
          href="/invoices/new"
          className={buttonStyles({ variant: 'primary', size: 'sm', className: 'ml-1' })}
        >
          <Plus className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">New invoice</span>
          <span className="sm:hidden">New</span>
        </Link>
      </div>
    </header>
  );
}
