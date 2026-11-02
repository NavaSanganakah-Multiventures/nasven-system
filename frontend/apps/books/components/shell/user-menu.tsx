'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Command, LogOut, Settings, ShieldCheck, UserRound } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { useToast } from '@/components/toast';
import { initials, shortId } from '@/lib/format';
import { cn } from '@/lib/utils';

export function UserMenu({ onOpenSearch }: { onOpenSearch: () => void }) {
  const router = useRouter();
  const { user, logout } = useAuth();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const handle = initials(user?.email?.split('@')[0] || user?.role || 'NA');

  async function signOut() {
    setSigningOut(true);
    await logout();
    toast({ title: 'Signed out', description: 'Your local session has been cleared.', tone: 'info' });
    setOpen(false);
    setSigningOut(false);
    router.replace('/login');
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex items-center gap-2 rounded-lg border border-transparent p-1 pr-2 transition-colors hover:border-white/[0.07] hover:bg-white/[0.04]"
        aria-label="Account menu"
        aria-expanded={open}
      >
        <span className="grid h-7 w-7 place-items-center rounded-full border border-brass-400/25 bg-gradient-to-br from-brass-400/20 to-brass-500/5 text-[10px] font-semibold text-brass-200">
          {handle}
        </span>
        <span className="hidden max-w-[120px] truncate text-[11px] text-slate-400 lg:block">
          {user?.email?.split('@')[0]}
        </span>
      </button>

      {open ? (
        <>
          <button
            type="button"
            className="fixed inset-0 z-40 cursor-default"
            onClick={() => setOpen(false)}
            aria-label="Close account menu"
          />
          <div className="animate-scale absolute right-0 top-11 z-50 w-64 overflow-hidden rounded-xl border border-white/[0.09] bg-ink-900/95 shadow-[0_30px_80px_-24px_rgba(0,0,0,0.9)] backdrop-blur-xl">
            <div className="border-b border-white/[0.07] px-4 py-3.5">
              <div className="flex items-center gap-2.5">
                <span className="grid h-9 w-9 place-items-center rounded-full border border-brass-400/25 bg-brass-400/10 text-[11px] font-semibold text-brass-200">
                  {handle}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-slate-200">{user?.email}</p>
                  <p className="mt-0.5 flex items-center gap-1 text-[9px] uppercase tracking-[0.12em] text-slate-600">
                    <ShieldCheck className="h-2.5 w-2.5" />
                    {user?.role} · {shortId(user?.orgId || '')}
                  </p>
                </div>
              </div>
            </div>

            <div className="p-1.5">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpenSearch();
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[11px] text-slate-400 transition-colors hover:bg-white/[0.04] hover:text-slate-200"
              >
                <Command className="h-3.5 w-3.5 text-slate-600" />
                Command menu
                <span className="ml-auto font-mono text-[9px] text-slate-700">⌘K</span>
              </button>
              <Link
                href="/settings"
                onClick={() => setOpen(false)}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[11px] text-slate-400 transition-colors hover:bg-white/[0.04] hover:text-slate-200"
              >
                <Settings className="h-3.5 w-3.5 text-slate-600" />
                Workspace settings
              </Link>
              <Link
                href="/invoices?status=PAID"
                onClick={() => setOpen(false)}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[11px] text-slate-400 transition-colors hover:bg-white/[0.04] hover:text-slate-200"
              >
                <UserRound className="h-3.5 w-3.5 text-slate-600" />
                My settled invoices
              </Link>
            </div>

            <div className="border-t border-white/[0.07] p-1.5">
              <button
                type="button"
                onClick={() => void signOut()}
                disabled={signingOut}
                className={cn(
                  'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[11px] transition-colors',
                  'text-danger/80 hover:bg-danger/10 hover:text-danger disabled:opacity-50'
                )}
              >
                <LogOut className="h-3.5 w-3.5" />
                {signingOut ? 'Signing out…' : 'Sign out'}
              </button>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
