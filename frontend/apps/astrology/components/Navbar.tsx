'use client';

// Astrology NASA — Top navigation bar (Hindi + English mix)

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Sparkles, LogOut } from 'lucide-react';
import { useAuth } from './AuthProvider';

const TOOL_LINKS = [
  { href: '/tools', label: 'उपकरण' },
  { href: '/tools/astro', label: 'कुंडली' },
  { href: '/tools/yogas', label: 'योग-दोष' },
  { href: '/tools/sadesati', label: 'साढ़े साती' },
  { href: '/tools/choghadiya', label: 'चौघड़िया' },
  { href: '/tools/matchmaking', label: 'मिलान' },
  { href: '/consult', label: 'परामर्श' },
  { href: '/pricing', label: 'योजनाएँ' },
];

export default function Navbar() {
  const pathname = usePathname();
  const { user, isLoggedIn, logout } = useAuth();

  const isActive = (href: string) => pathname === href || pathname.startsWith(href + '/');

  return (
    <nav className="sticky top-0 z-50 border-b border-amber-500/20 bg-[#080c18]/90 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
        <Link href="/" className="flex items-center gap-2 text-lg font-bold text-amber-400">
          <Sparkles className="h-5 w-5" />
          <span>Astrology <span className="text-slate-200">NASA</span></span>
        </Link>

        <div className="hidden items-center gap-1 md:flex">
          {TOOL_LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`rounded-lg px-3 py-2 text-sm transition ${
                isActive(l.href)
                  ? 'bg-amber-500/15 text-amber-300'
                  : 'text-slate-300 hover:bg-white/5 hover:text-white'
              }`}
            >
              {l.label}
            </Link>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/consult"
            className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 md:hidden"
          >
            परामर्श
          </Link>
          {isLoggedIn ? (
            <>
              <Link
                href="/dashboard"
                className={`rounded-lg px-3 py-2 text-sm ${
                  isActive('/dashboard')
                    ? 'bg-amber-500/15 text-amber-300'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {user?.name || 'डैशबोर्ड'}
              </Link>
              <button
                onClick={logout}
                className="flex items-center gap-1 rounded-lg px-3 py-2 text-sm text-slate-400 hover:text-red-400"
              >
                <LogOut className="h-4 w-4" /> लॉगआउट
              </button>
            </>
          ) : (
            <>
              <Link href="/login" className="rounded-lg px-3 py-2 text-sm text-slate-300 hover:text-white">
                लॉगिन
              </Link>
              <Link
                href="/register"
                className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-black hover:bg-amber-400"
              >
                पंजीकरण
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
