'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { LogOut, Sparkles, User } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import ThemeToggle from '@/components/ThemeToggle';
import { cn } from '@/lib/cn';
import { NAV_GROUPS, PRIMARY_LINKS, toolsByCategory } from './nav-config';

export default function MobileNav({ open, onClose }: { open: boolean; onClose: () => void }) {
  const pathname = usePathname();
  const { user, isLoggedIn, logout } = useAuth();
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // Keyboard contract for the drawer: focus moves into it on open, Tab is
  // trapped inside, Escape closes it, and focus returns to the trigger. Body
  // scroll locks so the page behind cannot move under the panel.
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    const focusables = () =>
      Array.from(
        panel?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
        ) ?? []
      );
    focusables()[0]?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab') return;
      const items = focusables();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      opener?.focus();
    };
  }, [open]);

  if (!open) return null;

  const isActive = (href: string) =>
    pathname === href || (href !== '/' && pathname.startsWith(`${href}/`));

  // Return to the page the visitor opened the menu from, not always /dashboard.
  const next =
    pathname && pathname !== '/' && !pathname.startsWith('/login') && !pathname.startsWith('/register')
      ? pathname
      : null;
  const loginHref = next ? `/login?next=${encodeURIComponent(next)}` : '/login';
  const registerHref = next ? `/register?next=${encodeURIComponent(next)}` : '/register';

  return (
    <>
      {/* Tap outside closes the panel. Without this the menu stayed open over
          the page and swallowed taps meant for the content behind it. */}
      {/* The header has backdrop-blur, which makes it the containing block for
          fixed children — so this stays absolute from the header's bottom. */}
      <button
        type="button"
        aria-label="नेविगेशन बंद करें"
        onClick={onClose}
        className="absolute inset-x-0 top-full z-40 h-[100dvh] bg-background/70 lg:hidden"
      />
      <div
        id="mobile-nav"
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="मोबाइल नेविगेशन"
        className="absolute inset-x-0 top-full z-50 max-h-[calc(100vh-4rem)] overflow-y-auto border-t border-line bg-background/98 px-4 pb-8 pt-4 shadow-2xl backdrop-blur-xl lg:hidden"
      >
      <div className="mb-4 flex items-center gap-2">
        <Link
          href="/consult"
          onClick={onClose}
          className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-amber-500 py-2.5 text-xs font-semibold text-accent-contrast"
        >
          <Sparkles className="h-4 w-4" aria-hidden="true" /> आचार्य परामर्श बुक करें
        </Link>
        <ThemeToggle />
      </div>

      {/* Account row sits at the top of the drawer. It used to live at the
          very bottom, under every tool group, so on a phone the login link
          was off-screen until the whole menu was scrolled. */}
      <div className="mb-4 flex items-center justify-between rounded-xl border border-line bg-surface/60 px-3 py-2.5 text-xs">
        {isLoggedIn ? (
          <>
            <Link
              href="/dashboard"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 font-medium text-accent"
            >
              <User className="h-3.5 w-3.5" aria-hidden="true" /> {user?.name || 'डैशबोर्ड'}
            </Link>
            <button
              type="button"
              onClick={() => {
                logout();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 text-red-600 hover:underline dark:text-red-400"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" /> लॉगआउट
            </button>
          </>
        ) : (
          <>
            <Link
              href={loginHref}
              onClick={onClose}
              className="inline-flex items-center gap-1.5 text-slate-300 hover:text-foreground"
            >
              <User className="h-3.5 w-3.5 text-accent" aria-hidden="true" /> लॉगिन करें
            </Link>
            <Link href={registerHref} onClick={onClose} className="font-semibold text-accent">
              निःशुल्क खाता बनाएं →
            </Link>
          </>
        )}
      </div>

      <nav aria-label="उपकरण और पेज" className="space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {PRIMARY_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={onClose}
              className={cn(
                'rounded-lg px-3 py-1.5 text-xs font-medium transition',
                isActive(link.href)
                  ? 'bg-accent/15 text-accent'
                  : 'text-slate-300 hover:bg-surface-2 hover:text-foreground'
              )}
            >
              {link.label}
            </Link>
          ))}
        </div>

        {NAV_GROUPS.map((group) => (
          <div key={group.id} className="rounded-xl border border-line bg-surface/60 p-3">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-accent">
              {group.title}
            </p>
            <div className="grid grid-cols-2 gap-1">
              {toolsByCategory(group.id).map((tool) => (
                <Link
                  key={tool.href}
                  href={tool.href}
                  onClick={onClose}
                  className={cn(
                    'flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[11px] transition',
                    isActive(tool.href)
                      ? 'bg-accent/15 text-accent'
                      : 'text-slate-300 hover:bg-surface-2 hover:text-foreground'
                  )}
                >
                  <tool.icon className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span className="truncate">{tool.title}</span>
                </Link>
              ))}
            </div>
          </div>
        ))}
      </nav>
      </div>
    </>
  );
}
