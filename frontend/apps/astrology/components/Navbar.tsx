'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Frontend — Responsive Top Navigation Bar
 * Features: Desktop Mega Navigation + Mobile Slide Drawer Menu.
 * Rule 06 / Rule 12 compliant: Sub-250 lines.
 */

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, useEffect } from 'react';
import {
  Sparkles,
  LogOut,
  Menu,
  X,
  Compass,
  Calendar,
  Layers,
  HeartHandshake,
  User,
  ShieldAlert,
} from 'lucide-react';
import { useAuth } from './AuthProvider';

const PRIMARY_LINKS = [
  { href: '/tools/astro', label: 'कुंडली' },
  { href: '/tools/yogas', label: 'योग-दोष' },
  { href: '/tools/sadesati', label: 'साढ़े साती' },
  { href: '/tools/panchang', label: 'पंचांग' },
  { href: '/tools/choghadiya', label: 'चौघड़िया' },
  { href: '/tools/matchmaking', label: 'मिलान' },
  { href: '/consult', label: 'परामर्श' },
  { href: '/tools', label: 'सभी उपकरण' },
];

const MOBILE_CATEGORIES = [
  {
    title: 'कुण्डली व वर्ग चक्र',
    icon: Compass,
    links: [
      { href: '/tools/astro', label: 'लग्न चक्र व षड्बल' },
      { href: '/tools/varga', label: 'षोडशवर्ग (D1-D60)' },
      { href: '/tools/ashtakavarga', label: 'अष्टकवर्ग (SAV/BAV)' },
      { href: '/tools/report', label: 'सम्पूर्ण जन्मपत्रिका PDF' },
    ],
  },
  {
    title: 'दशा, योग व फलित',
    icon: Sparkles,
    links: [
      { href: '/tools/yogas', label: 'वैदिक योग व दोष' },
      { href: '/tools/sadesati', label: 'शनि साढ़े साती' },
      { href: '/tools/dasha', label: 'विम्शोत्तरी व योगिनी दशा' },
      { href: '/tools/kp-jaimini', label: 'के.पी. व जैमिनी' },
      { href: '/tools/varshphal', label: 'ताजिक वर्षफल' },
      { href: '/tools/lalkitab', label: 'लाल किताब चक्र' },
    ],
  },
  {
    title: 'पंचांग, मुहूर्त व परामर्श',
    icon: Calendar,
    links: [
      { href: '/tools/panchang', label: 'दैनिक पंचांग' },
      { href: '/tools/choghadiya', label: 'चौघड़िया व 24 होरा' },
      { href: '/tools/muhurat', label: 'विवाह मुहूर्त' },
      { href: '/tools/prashna', label: 'प्रश्न कुण्डली' },
      { href: '/consult', label: 'आचार्य परामर्श अपॉइंटमेंट' },
      { href: '/pricing', label: 'योजनाएँ व शुल्क' },
    ],
  },
];

export default function Navbar() {
  const pathname = usePathname();
  const { user, isLoggedIn, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Close mobile drawer on route change
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  const isActive = (href: string) =>
    pathname === href || (href !== '/' && href !== '/tools' && pathname.startsWith(href + '/'));

  return (
    <nav className="sticky top-0 z-50 border-b border-amber-500/20 bg-[#070a14]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
        {/* Brand Logo */}
        <Link href="/" className="flex items-center gap-2 group">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/30 group-hover:scale-105 transition">
            🕉️
          </span>
          <div className="leading-tight">
            <span className="text-base sm:text-lg font-bold text-amber-400 group-hover:text-amber-300 transition">
              NASVEN <span className="text-slate-100">Astrology</span>
            </span>
            <span className="hidden sm:block text-[10px] tracking-widest text-slate-400 uppercase">
              Vedic Jyotish & Ephemeris
            </span>
          </div>
        </Link>

        {/* Desktop Navigation Links */}
        <div className="hidden lg:flex items-center gap-1">
          {PRIMARY_LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                isActive(l.href)
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  : 'text-slate-300 hover:bg-white/5 hover:text-white'
              }`}
            >
              {l.label}
            </Link>
          ))}
        </div>

        {/* Right CTA / Auth & Mobile Toggle */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Quick Consult CTA button on desktop/tablet */}
          <Link
            href="/consult"
            className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-amber-500 to-amber-600 px-3.5 py-1.5 text-xs font-semibold text-black shadow-sm hover:from-amber-400 hover:to-amber-500 transition"
          >
            <Sparkles className="h-3.5 w-3.5" />
            परामर्श बुक करें
          </Link>

          {isLoggedIn ? (
            <div className="flex items-center gap-2">
              <Link
                href="/dashboard"
                className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs transition ${
                  isActive('/dashboard')
                    ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                    : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-700 hover:text-white'
                }`}
              >
                <User className="h-3.5 w-3.5 text-amber-400" />
                <span className="max-w-[100px] truncate">{user?.name || 'डैशबोर्ड'}</span>
              </Link>
              <button
                onClick={logout}
                title="लॉगआउट"
                className="rounded-lg border border-slate-800 p-1.5 text-slate-400 hover:border-red-500/40 hover:text-red-400 transition"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="hidden sm:flex items-center gap-2">
              <Link
                href="/login"
                className="rounded-lg px-3 py-1.5 text-xs text-slate-300 hover:text-white transition"
              >
                लॉगिन
              </Link>
              <Link
                href="/register"
                className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-300 hover:bg-amber-500/20 transition"
              >
                पंजीकरण
              </Link>
            </div>
          )}

          {/* Mobile Hamburger Toggle */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="rounded-lg border border-slate-800 bg-slate-900/80 p-2 text-slate-300 hover:border-amber-500/40 hover:text-white lg:hidden transition"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="h-5 w-5 text-amber-400" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Responsive Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-slate-800 bg-[#070a14]/98 px-4 py-5 shadow-2xl backdrop-blur-xl animate-in slide-in-from-top-2 duration-200">
          {/* Quick Consult CTA on Mobile */}
          <div className="mb-4">
            <Link
              href="/consult"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 py-2.5 text-center text-xs font-semibold text-black shadow-md"
            >
              <Sparkles className="h-4 w-4" /> आचार्य परामर्श अपॉइंटमेंट बुक करें
            </Link>
          </div>

          {/* Categories Grid */}
          <div className="space-y-4">
            {MOBILE_CATEGORIES.map((cat) => (
              <div key={cat.title} className="rounded-xl border border-slate-800/80 bg-slate-900/40 p-3">
                <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-amber-400">
                  <cat.icon className="h-3.5 w-3.5" />
                  <span>{cat.title}</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {cat.links.map((link) => (
                    <Link
                      key={link.href}
                      href={link.href}
                      className={`rounded-lg px-2.5 py-1.5 text-xs transition ${
                        isActive(link.href)
                          ? 'bg-amber-500/20 text-amber-300 font-medium'
                          : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                      }`}
                    >
                      {link.label}
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Mobile Auth Links */}
          <div className="mt-5 pt-4 border-t border-slate-800 flex items-center justify-between text-xs">
            {isLoggedIn ? (
              <>
                <Link href="/dashboard" className="text-amber-400 font-medium">
                  डैशबोर्ड ({user?.name})
                </Link>
                <button onClick={logout} className="text-red-400 hover:underline">
                  लॉगआउट
                </button>
              </>
            ) : (
              <>
                <Link href="/login" className="text-slate-300 hover:text-white">
                  लॉगिन करें
                </Link>
                <Link href="/register" className="text-amber-400 font-semibold">
                  निःशुल्क खाता बनाएं →
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}
