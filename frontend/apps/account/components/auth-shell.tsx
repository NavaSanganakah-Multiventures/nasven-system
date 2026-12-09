import type { ReactNode } from 'react';
import Link from 'next/link';
import { Compass, Flame, Globe, KeyRound, ShieldCheck } from 'lucide-react';
import { SacredOrbit } from './sacred-orbit';

const CONNECTED_PORTALS = [
  { label: 'ज्योतिष मंच', host: 'astrology.nasven.com', Icon: Compass },
  { label: 'यज्ञ आश्रम', host: 'www.yagyaashram.com', Icon: Flame },
  { label: 'मुख्य पोर्टल', host: 'www.nasven.com', Icon: Globe },
];

/**
 * Sovereign split-layout shell shared across login, registration, email
 * verification, and password recovery screens so the experience never drifts.
 */
export function AuthShell({
  eyebrow,
  title,
  intro,
  stepBadge,
  children,
  footer,
}: {
  eyebrow: string;
  title: string;
  intro?: string;
  stepBadge?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="relative min-h-screen overflow-hidden px-4 py-8 sm:px-6 lg:py-12">
      <div className="mx-auto grid w-full max-w-5xl grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
        {/* Primary Vault Card (first in DOM & mobile view for immediate access; left on desktop) */}
        <main className="mx-auto w-full max-w-md lg:col-span-7">
          <div className="mb-4 flex items-center justify-between lg:hidden">
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 group rounded-lg"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-saffron-400/40 bg-saffron-400/10 text-sm font-bold text-saffron-300">
                ॐ
              </span>
              <span className="text-sm font-semibold tracking-tight text-mist-100">
                NASVEN <span className="text-saffron-400">Account</span>
              </span>
            </Link>
            <span className="rounded-full border border-signal-500/30 bg-signal-500/10 px-2.5 py-0.5 text-[10px] font-mono uppercase tracking-wider text-signal-300">
              OIDC 1.0
            </span>
          </div>

          <div className="relative overflow-hidden rounded-2xl border border-ink-700 bg-ink-900/85 shadow-2xl shadow-black/60 backdrop-blur-xl">
            {/* Signature Saffron-to-Emerald Sovereign Hairline */}
            <div
              aria-hidden="true"
              className="h-1 w-full bg-gradient-to-r from-saffron-500 via-saffron-300 to-signal-400"
            />

            <div className="p-6 sm:p-8">
              <div className="mb-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-saffron-400">
                    {eyebrow}
                  </p>
                  {stepBadge ? (
                    <span className="rounded-full border border-signal-500/30 bg-signal-500/10 px-2.5 py-0.5 text-[11px] font-medium text-signal-300">
                      {stepBadge}
                    </span>
                  ) : null}
                </div>

                <h1 className="mt-2.5 text-2xl font-bold leading-tight tracking-tight text-mist-100 sm:text-3xl">
                  {title}
                </h1>

                {intro ? (
                  <p className="mt-2.5 text-sm leading-relaxed text-mist-400">
                    {intro}
                  </p>
                ) : null}
              </div>

              {children}

              {footer ? (
                <div className="mt-6 border-t border-ink-700/80 pt-5 text-sm leading-relaxed text-mist-400">
                  {footer}
                </div>
              ) : null}
            </div>
          </div>
        </main>

        {/* Companion Identity Panel: NASVEN Brand & Connected Ecosystem */}
        <aside className="flex flex-col justify-between space-y-6 lg:col-span-5">
          <div className="rounded-2xl border border-ink-700/80 bg-ink-900/75 p-6 backdrop-blur-xl shadow-2xl shadow-black/40">
            <div className="flex items-center justify-between gap-4">
              <Link
                href="/"
                className="inline-flex items-center gap-3 group rounded-lg"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-saffron-400/40 bg-saffron-400/10 text-base font-bold text-saffron-300 shadow-inner shadow-saffron-500/10 transition group-hover:border-saffron-300">
                  ॐ
                </span>
                <span>
                  <span className="block text-base font-semibold tracking-tight text-mist-100">
                    NASVEN <span className="text-saffron-400">Account</span>
                  </span>
                  <span className="block text-[11px] font-mono uppercase tracking-[0.16em] text-mist-400">
                    OpenID Connect 1.0
                  </span>
                </span>
              </Link>

              <div className="hidden sm:block w-16 h-16 shrink-0 text-saffron-300">
                <SacredOrbit className="h-full w-full" />
              </div>
            </div>

            <div className="mt-6">
              <h2 className="text-lg font-semibold leading-snug text-mist-100">
                एक स्वदेशी डिजिटल पहचान, सभी वैदिक सेवाओं का द्वार
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-mist-400">
                एक बार सुरक्षित प्रमाणित होने पर आपका क्रॉस-सबडोमेन सत्र बिना बार-बार पासवर्ड डाले हर जुड़े मंच पर कार्य करता है।
              </p>
            </div>

            {/* Connected Portals Preview */}
            <div className="mt-5 space-y-2 border-t border-ink-700/80 pt-4">
              <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-mist-400">
                जुड़े प्रमुख प्लेटफ़ॉर्म
              </p>
              <div className="space-y-1.5">
                {CONNECTED_PORTALS.map(({ label, host, Icon }) => (
                  <div
                    key={host}
                    className="flex items-center justify-between rounded-lg border border-ink-700/60 bg-ink-950/60 px-3 py-2 text-xs"
                  >
                    <span className="flex items-center gap-2 font-medium text-mist-100">
                      <Icon className="h-3.5 w-3.5 text-saffron-400" aria-hidden="true" />
                      {label}
                    </span>
                    <span className="font-mono text-[11px] text-mist-400">{host}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Cryptographic & Sovereignty Trust Row */}
            <div className="mt-5 flex flex-wrap gap-2 pt-1">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-signal-500/30 bg-signal-500/10 px-2.5 py-1 text-[11px] font-medium text-signal-300">
                <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                PKCE + RS256 OIDC
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-saffron-400/30 bg-saffron-400/10 px-2.5 py-1 text-[11px] font-medium text-saffron-300">
                <KeyRound className="h-3 w-3" aria-hidden="true" />
                2FA ईमेल सुरक्षा
              </span>
            </div>
          </div>

          <p className="px-1 text-[11px] leading-relaxed text-mist-400">
            NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED · CIN: U62011MP2026OPC087708
          </p>
        </aside>
      </div>
    </div>
  );
}
