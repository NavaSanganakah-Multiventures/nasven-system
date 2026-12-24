'use client';

import React, { useState, useEffect, useRef, useSyncExternalStore } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ShieldCheck, 
  Menu, 
  X, 
  ExternalLink, 
  Sparkles, 
  Cpu, 
  Layers, 
  Lock,
  LogOut,
  UserCheck,
  ChevronRight
} from 'lucide-react';
import {
  getStoredSiteUser,
  logoutSiteOidc,
  SITE_OIDC_EVENT,
  type SiteOidcUser,
} from '@/lib/oidc';

const emptySubscribe = () => () => {};
let cachedSiteUserRaw: string | null | undefined;
let cachedSiteUser: SiteOidcUser | null = null;

function subscribeSiteAuth(cb: () => void) {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('storage', cb);
  window.addEventListener(SITE_OIDC_EVENT, cb);
  return () => {
    window.removeEventListener('storage', cb);
    window.removeEventListener(SITE_OIDC_EVENT, cb);
  };
}

function getSiteUserSnapshot(): SiteOidcUser | null {
  if (typeof window === 'undefined') return null;
  const user = getStoredSiteUser();
  const raw = user ? JSON.stringify(user) : null;
  if (raw === cachedSiteUserRaw) return cachedSiteUser;
  cachedSiteUserRaw = raw;
  cachedSiteUser = user;
  return cachedSiteUser;
}

interface NavbarProps {
  onOpenSSO: () => void;
  onOpenVision: () => void;
}

export function Navbar({ onOpenSSO, onOpenVision }: NavbarProps) {
  const isMounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const signedInUser = useSyncExternalStore(subscribeSiteAuth, getSiteUserSnapshot, () => null);
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mobileMenuRef = useRef<HTMLDivElement>(null);
  const mobileToggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // The mobile dialog is hidden at xl and above. If the viewport grows while
  // it is open, close it so the hidden dialog unmounts, its focus trap is
  // released and it does not reappear stale when the viewport shrinks again.
  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 1280px)');
    const onChange = (event: MediaQueryListEvent) => {
      if (event.matches) setMobileMenuOpen(false);
    };
    desktop.addEventListener('change', onChange);
    return () => desktop.removeEventListener('change', onChange);
  }, []);

  // Mobile menu keyboard contract: Escape closes it, focus is trapped inside
  // while it is open, and closing returns focus to the toggle button.
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const menu = mobileMenuRef.current;
    const focusables = () =>
      Array.from(
        menu?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
        ) ?? []
      );
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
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
    focusables()[0]?.focus();
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      mobileToggleRef.current?.focus();
    };
  }, [mobileMenuOpen]);

  const navLinks = [
    { name: 'Ecosystem', href: '#ecosystem' },
    { name: 'About', href: '#about' },
    { name: 'Our Roots', href: '#identity' },
    { name: 'Architecture', href: '#infrastructure' },
    { name: 'Governance', href: '/legal/governance' },
    { name: 'Contact', href: '#contact' },
  ];

  return (
    <header 
      id="main-navbar"
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        isScrolled 
          ? 'bg-background/85 backdrop-blur-xl border-b border-line/80 shadow-2xl shadow-cyan-950/20 py-3.5' 
          : 'bg-transparent py-5'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between">
          
          {/* Left: Brand Logo & Identifier */}
          <a 
            id="brand-logo-link"
            href="/" 
            className="flex items-center gap-3 group focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-lg p-1"
          >
            {/* Geometric Visionary Emblem */}
            <div className="relative w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500 via-blue-600 to-indigo-600 p-[1px] shadow-lg shadow-cyan-500/20 group-hover:shadow-cyan-400/40 transition-shadow">
              <div className="w-full h-full bg-surface rounded-[11px] flex items-center justify-center relative overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-tr from-cyan-500/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                <span className="font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-sky-300 to-indigo-300 text-lg tracking-wider">
                  N
                </span>
                <span className="absolute -bottom-1 -right-1 w-2.5 h-2.5 bg-cyan-400 rounded-full blur-[1px] animate-pulse" />
              </div>
            </div>

            <div className="flex flex-col">
              <div className="flex items-center gap-2">
                <span className="text-xl sm:text-2xl font-bold tracking-tight text-foreground group-hover:text-cyan-300 transition-colors font-sans">
                  Nasven
                </span>
                <span className="text-[10px] tracking-widest font-mono uppercase px-1.5 py-0.5 rounded border border-cyan-500/30 text-cyan-300 bg-cyan-500/10 hidden sm:inline-block">
                  HUB
                </span>
              </div>
              <span className="hidden max-w-full text-[11px] text-muted tracking-tight 2xl:flex items-center gap-1 font-mono">
                <span>Unit of:</span>
                <span className="min-w-0 truncate font-medium text-text-soft">NavaSanganakah Multiventures (OPC) Private Limited</span>
              </span>
            </div>
          </a>

          {/* Middle: Desktop Navigation Links */}
          <nav id="desktop-nav-menu" className="hidden xl:flex items-center gap-1 xl:gap-2 bg-surface/60 p-1.5 rounded-full border border-line/80 backdrop-blur-md shadow-inner shadow-black/40">
            {navLinks.map((link) => (
              <a
                key={link.name}
                id={`nav-link-${link.name.toLowerCase().replace(/\s+/g, '-')}`}
                href={link.href}
                className="px-4 py-1.5 text-xs lg:text-sm font-medium text-text-soft hover:text-foreground hover:bg-line/80 rounded-full transition-all duration-200"
              >
                {link.name}
              </a>
            ))}
            <button
              id="nav-vision-button"
              onClick={onOpenVision}
              type="button"
              className="px-3.5 py-1.5 text-xs lg:text-sm font-medium text-cyan-300 hover:text-cyan-200 hover:bg-cyan-500/15 rounded-full transition-all flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
              <span>Vision & Ethos</span>
            </button>
          </nav>

          {/* Right: SSO Login Button / Signed-in Badge & Mobile Menu Trigger */}
          <div className="flex items-center gap-3">
            {isMounted && signedInUser ? (
              <div className="hidden sm:flex items-center gap-2 rounded-xl border border-cyan-500/30 bg-surface/90 px-3 py-1.5">
                <UserCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="max-w-[140px] truncate text-xs sm:text-sm font-medium text-cyan-100">
                  {signedInUser.name}
                </span>
                <button
                  id="nasven-sso-logout-btn"
                  type="button"
                  onClick={logoutSiteOidc}
                  className="ml-1 inline-flex items-center gap-1 rounded-lg border border-line-strong px-2.5 py-1 text-xs font-medium text-rose-300 hover:border-rose-500/40 hover:bg-rose-500/10 transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Logout</span>
                </button>
              </div>
            ) : (
              <button
                id="nasven-sso-login-btn"
                onClick={onOpenSSO}
                type="button"
                className="relative hidden overflow-hidden rounded-xl p-[1px] group focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 sm:block"
              >
                <span className="absolute inset-0 bg-gradient-to-r from-cyan-500 via-blue-500 to-indigo-600 rounded-xl transition-all duration-300 group-hover:opacity-100 opacity-80" />
                <span className="relative flex items-center gap-2 px-4 sm:px-5 py-2 sm:py-2.5 rounded-[11px] bg-surface text-foreground font-medium text-xs sm:text-sm transition-all duration-300 group-hover:bg-background group-hover:text-cyan-200">
                  <Lock className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-cyan-400 group-hover:scale-110 transition-transform" />
                  <span className="tracking-wide font-medium whitespace-nowrap">NASVEN Account Login</span>
                </span>
              </button>
            )}

            {/* Mobile Menu Button */}
            <button
              id="mobile-nav-toggle"
              ref={mobileToggleRef}
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-menu"
              className="xl:hidden p-2 rounded-xl bg-surface/80 border border-line text-text-soft hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              aria-label={mobileMenuOpen ? 'नेविगेशन मेनू बंद करें' : 'नेविगेशन मेनू खोलें'}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>

        </div>
      </div>

      {/* Mobile Navigation Dropdown */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            id="mobile-nav-menu"
            ref={mobileMenuRef}
            role="dialog"
            aria-modal="true"
            aria-label="मोबाइल नेविगेशन"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="xl:hidden border-b border-line bg-background/95 backdrop-blur-2xl px-4 pt-3 pb-6 mt-3 shadow-2xl"
          >
            <div className="flex flex-col gap-2">
              {navLinks.map((link) => (
                <a
                  key={link.name}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-3 py-2 text-sm font-medium text-text-soft hover:text-cyan-300 hover:bg-line rounded-lg transition-colors flex items-center justify-between"
                >
                  <span>{link.name}</span>
                  <ChevronRight className="w-4 h-4 text-muted" />
                </a>
              ))}
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenVision();
                }}
                className="px-3 py-2 text-sm font-medium text-cyan-300 hover:bg-cyan-500/10 rounded-lg transition-colors flex items-center justify-between text-left"
              >
                <span className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-cyan-400" />
                  Vision & Ethos
                </span>
                <ChevronRight className="w-4 h-4 text-cyan-500" />
              </button>
              
              <div className="pt-3 border-t border-line mt-2">
                {isMounted && signedInUser ? (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3 py-2 text-xs text-cyan-100">
                      <UserCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span className="truncate font-medium">{signedInUser.name}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        logoutSiteOidc();
                      }}
                      className="w-full py-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-200 font-medium text-sm flex items-center justify-center gap-2"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Logout ({signedInUser.email || 'OpenID'})</span>
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenSSO();
                    }}
                    className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-foreground font-medium text-sm flex items-center justify-center gap-2 shadow-lg shadow-cyan-500/20"
                  >
                    <Lock className="w-4 h-4" />
                    <span>NASVEN Account Login</span>
                  </button>
                )}
              </div>

              <div className="pt-3 text-center px-2">
                <span className="text-xs text-muted font-mono">
                  Unit of: <span className="text-cyan-400 font-semibold">NavaSanganakah Multiventures (OPC) Private Limited</span>
                </span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
