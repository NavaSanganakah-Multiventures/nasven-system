'use client';

import Link from 'next/link';
import { LogOut, UserRound } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';

export function Navbar() {
  const { user, isLoggedIn, isAuthReady, logout } = useAuth();

  return (
    <nav className="border-b border-[var(--border)] bg-surface">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-y-3 px-4 py-3 sm:flex-nowrap">
        <Link href="/" className="flex shrink-0 items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-accent-strong to-accent-pressed text-lg text-accent-contrast">
            🕉️
          </span>
          <span className="leading-tight">
            <span className="block text-base font-bold text-[var(--text)]">
              NASVEN <span className="text-[var(--accent)]">Consult</span>
            </span>
            <span className="hidden text-[10px] text-[var(--text-muted)] sm:block">
              सत्यापित ज्योतिषी परामर्श
            </span>
          </span>
        </Link>

        <div className="flex w-full items-center justify-between gap-3 text-xs sm:w-auto sm:justify-end">
          <Link href="/appointments" className="inline-flex min-h-11 items-center whitespace-nowrap text-[var(--text-muted)] hover:text-[var(--accent)]">
            मेरे अपॉइंटमेंट
          </Link>
          <Link href="/portal" className="hidden text-[var(--text-muted)] hover:text-[var(--accent)] sm:inline">
            ज्योतिषी पोर्टल
          </Link>
          <a href="https://astrology.nasven.com" className="hidden text-[var(--text-muted)] hover:text-[var(--accent)] md:inline">
            कुंडली व गणना
          </a>

          {isAuthReady && isLoggedIn && user ? (
            <span className="flex items-center gap-2">
              <span className="hidden max-w-40 items-center gap-1 truncate rounded-full bg-[var(--accent-light)] px-2.5 py-1 font-semibold text-[var(--accent-hover)] sm:flex">
                <UserRound className="h-3 w-3" /> {user.email}
              </span>
              <button
                type="button"
                onClick={logout}
                className="flex items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1 font-semibold text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
              >
                <LogOut className="h-3 w-3" /> लॉगआउट
              </button>
            </span>
          ) : (
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center rounded-lg bg-[var(--accent)] px-3 py-1.5 font-bold text-accent-contrast hover:bg-[var(--accent-hover)]"
            >
              लॉगिन
            </Link>
          )}
        </div>
      </div>
    </nav>
  );
}
