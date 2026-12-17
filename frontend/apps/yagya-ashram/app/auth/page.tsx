'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Yagya Ashram Sovereign Portal — OpenID Connect (OIDC) Entry & Session Status
 */

import React, { useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { Flame, ShieldCheck, ArrowRight, LogOut, UserCheck } from 'lucide-react';
import { getStoredOidcUser, logoutOidc, startOidcLogin, type OidcUser } from '@/lib/oidc';

const emptySubscribe = () => () => {};
let cachedRawUser: string | null | undefined;
let cachedParsedUser: OidcUser | null = null;

function subscribeStorage(cb: () => void) {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('storage', cb);
  return () => window.removeEventListener('storage', cb);
}

function getClientUserSnapshot(): OidcUser | null {
  if (typeof window === 'undefined') return null;
  const user = getStoredOidcUser();
  const raw = user ? JSON.stringify(user) : null;
  if (raw === cachedRawUser) return cachedParsedUser;
  cachedRawUser = raw;
  cachedParsedUser = user;
  return cachedParsedUser;
}

export default function AuthPage() {
  const isMounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const user = useSyncExternalStore(subscribeStorage, getClientUserSnapshot, () => null);
  const [busy, setBusy] = useState(false);

  const handleLogin = async (mode: 'login' | 'register') => {
    setBusy(true);
    await startOidcLogin(mode);
  };

  return (
    <div className="min-h-screen bg-background text-slate-100 flex flex-col justify-between font-sans selection:bg-amber-500 selection:text-accent-contrast">
      <header className="p-6 border-b border-slate-900 flex items-center justify-between max-w-7xl mx-auto w-full">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-orange-600/20 border border-orange-500/40 flex items-center justify-center text-orange-400">
            <Flame className="w-5 h-5" />
          </div>
          <span className="font-serif text-xl font-bold text-foreground tracking-wide">यज्ञ आश्रम</span>
        </Link>
        <Link href="/" className="text-xs text-slate-400 hover:text-amber-400 transition">
          ← आश्रम मुख्य पृष्ठ पर लौटें
        </Link>
      </header>

      <main className="flex items-center justify-center p-4 my-8">
        <div className="w-full max-w-md rounded-3xl bg-surface border border-amber-500/30 p-8 shadow-2xl space-y-6">
          <div className="text-center">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-semibold mb-3">
              <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
              <span>NASVEN OpenID Connect SSO</span>
            </div>
            <h1 className="font-serif text-2xl font-bold text-foreground">यज्ञ आश्रम सदस्य प्रवेश</h1>
            <p className="text-xs text-slate-400 mt-1">
              एक केंद्रीय OpenID पहचान से सभी NASVEN वैदिक पोर्टल पर सुरक्षित प्रवेश
            </p>
          </div>

          {isMounted && user ? (
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-5 space-y-3 text-center">
              <UserCheck className="w-8 h-8 text-emerald-400 mx-auto" />
              <p className="text-sm font-semibold text-foreground">स्वागत है, {user.name} जी</p>
              <p className="text-xs text-slate-300">{user.email}</p>
              <div className="pt-2 flex flex-col gap-2">
                <Link
                  href="/"
                  className="w-full py-2.5 rounded-xl bg-amber-500 text-accent-contrast text-xs font-bold hover:bg-amber-400 transition"
                >
                  आश्रम पोर्टल पर जाएँ
                </Link>
                <button
                  type="button"
                  onClick={logoutOidc}
                  className="w-full py-2.5 rounded-xl border border-red-500/40 text-red-300 text-xs font-semibold hover:bg-red-500/10 flex items-center justify-center gap-1.5"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>OpenID से लॉगआउट करें</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleLogin('login')}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-orange-600 to-amber-500 hover:from-orange-500 hover:to-amber-400 text-accent-contrast font-bold text-sm flex items-center justify-center gap-2 transition disabled:opacity-60 cursor-pointer"
              >
                <span>NASVEN OpenID से लॉगिन करें</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleLogin('register')}
                className="w-full py-3 rounded-xl border border-amber-500/40 bg-slate-900/70 hover:bg-slate-800 text-amber-200 font-semibold text-xs transition disabled:opacity-60 cursor-pointer"
              >
                नया यजमान खाता बनाएँ (OpenID पंजीकरण)
              </button>
            </div>
          )}
        </div>
      </main>

      <footer className="p-6 text-center text-[11px] text-slate-500 border-t border-slate-900">
        नवासांगणकः मल्टीवेंचर्स (ओपीसी) प्राइवेट लिमिटेड • NASVEN OpenID Connect
      </footer>
    </div>
  );
}
