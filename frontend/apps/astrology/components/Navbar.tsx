'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { LogOut, Menu, Sparkles, User, X } from 'lucide-react';
import { useAuth } from './AuthProvider';
import ThemeToggle from './ThemeToggle';
import DesktopNav from './nav/DesktopNav';
import MobileNav from './nav/MobileNav';

/**
 * NASVEN Jyotish — responsive top navigation.
 * Desktop: primary links + full tool mega-menu. Below lg: drawer with every tool.
 */
export default function Navbar() {
  const pathname = usePathname();
  const { user, isLoggedIn, logout } = useAuth();
  const [mobileOpenPath, setMobileOpenPath] = useState<string | null>(null);
  const mobileOpen = mobileOpenPath === pathname;

  // Sign-in must come back to the page the person left, not always to the
  // dashboard: the account app honours `return_to`, and the handoff page reads
  // this `next` value. The home page keeps the dashboard default.
  const next = pathname && pathname !== '/' && !pathname.startsWith('/login') && !pathname.startsWith('/register')
    ? pathname
    : null;
  const loginHref = next ? `/login?next=${encodeURIComponent(next)}` : '/login';
  const registerHref = next ? `/register?next=${encodeURIComponent(next)}` : '/register';

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-background/85 backdrop-blur-xl">
      <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link href="/" className="group flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-accent/30 bg-accent/10 text-accent transition group-hover:scale-105">
            <span aria-hidden="true">🕉️</span>
          </span>
          <span className="leading-tight">
            <span className="block text-base font-bold text-foreground">
              NASVEN <span className="text-accent">Jyotish</span>
            </span>
            <span className="hidden text-[10px] uppercase tracking-[0.18em] text-muted sm:block">
              वैदिक ज्योतिष व दृक्-गणित
            </span>
          </span>
        </Link>

        <DesktopNav />

        <div className="flex items-center gap-2">
          <Link
            href="/consult"
            className="hidden items-center gap-1.5 rounded-xl bg-accent px-3.5 py-2 text-xs font-semibold text-accent-contrast transition hover:bg-accent-strong sm:inline-flex"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            परामर्श
          </Link>

          <ThemeToggle className="hidden sm:inline-flex" />

          {/* Auth controls must never wait on the session check to become
              visible. The old code replaced the whole login/register block
              with an invisible spacer until `isAuthReady` flipped, so a slow
              or unreachable auth endpoint left the header with no way in at
              all. Default to the signed-out links; the provider swaps them for
              the account/logout controls as soon as it knows there is a
              session. */}
          {isLoggedIn ? (
            <div className="hidden items-center gap-2 sm:flex">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface/70 px-3 py-2 text-xs text-text-soft transition hover:border-accent/50 hover:text-foreground"
              >
                <User className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                <span className="max-w-[110px] truncate">{user?.name || 'डैशबोर्ड'}</span>
              </Link>
              <button
                type="button"
                onClick={logout}
                title="लॉगआउट"
                aria-label="लॉगआउट"
                className="rounded-xl border border-line p-2 text-muted transition hover:border-red-500/40 hover:text-red-500"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <div className="hidden items-center gap-1.5 sm:flex">
              <Link
                href={loginHref}
                className="rounded-lg px-2.5 py-2 text-xs text-text-soft transition hover:text-foreground"
              >
                लॉगिन
              </Link>
              <Link
                href={registerHref}
                className="rounded-xl border border-accent/40 bg-accent/10 px-3 py-2 text-xs font-semibold text-accent transition hover:bg-accent/15"
              >
                पंजीकरण
              </Link>
            </div>
          )}

          {/* Mobile auth entry. Below `sm` the auth block above is hidden and
              the only login link used to sit at the bottom of the drawer —
              after every tool group, off-screen on a phone. This gives the
              header a visible, tappable account/login target at all times. */}
          <Link
            href={isLoggedIn ? '/dashboard' : loginHref}
            aria-label={isLoggedIn ? 'मेरा खाता' : 'लॉगिन करें'}
            title={isLoggedIn ? 'मेरा खाता' : 'लॉगिन करें'}
            className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface/80 px-2.5 py-2 text-xs font-medium text-text-soft transition hover:border-accent/40 hover:text-foreground sm:hidden"
          >
            <User className="h-4 w-4 text-accent" aria-hidden="true" />
            <span>{isLoggedIn ? 'खाता' : 'लॉगिन'}</span>
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpenPath((openPath) => (openPath === pathname ? null : pathname))}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav"
            aria-label={mobileOpen ? 'नेविगेशन बंद करें' : 'नेविगेशन खोलें'}
            className="rounded-xl border border-line bg-surface/80 p-2 text-text-soft transition hover:border-accent/40 hover:text-foreground lg:hidden"
          >
            {mobileOpen ? (
              <X className="h-5 w-5 text-accent" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      <MobileNav open={mobileOpen} onClose={() => setMobileOpenPath(null)} />
    </header>
  );
}
