'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Compass,
  Crown,
  ExternalLink,
  Flame,
  Globe,
  KeyRound,
  LogIn,
  LogOut,
  ShieldCheck,
  Smartphone,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { SacredOrbit } from '../components/sacred-orbit';
import { getJson, postJson } from '../lib/api';

interface MeResponse {
  success?: boolean;
  data?: {
    userId?: string;
    email?: string;
    orgId?: string;
    role?: string;
  };
}

const PORTALS = [
  {
    name: 'NASVEN Jyotish',
    subtitle: 'वैदिक जन्म कुंडली, पंचांग, दशा, अष्टकवर्ग व वर्षफल मंच',
    href: 'https://astrology.nasven.com',
    host: 'astrology.nasven.com',
    Icon: Compass,
  },
  {
    name: 'यज्ञ आश्रम (Yagya Ashram)',
    subtitle: 'वैदिक यज्ञ, संस्कार, शास्त्र-स्वाध्याय एवं आश्रम पोर्टल',
    href: 'https://www.yagyaashram.com',
    host: 'www.yagyaashram.com',
    Icon: Flame,
  },
  {
    name: 'NASVEN मुख्य केंद्र',
    subtitle: 'NASVEN डिजिटल इकोसिस्टम और तकनीकी परिचय पोर्टल',
    href: 'https://www.nasven.com',
    host: 'www.nasven.com',
    Icon: Globe,
  },
  {
    name: 'नवसङ्गणकः कॉर्पोरेट',
    subtitle: 'कॉर्पोरेट प्रशासन, नीतियाँ एवं विधिक विवरण पोर्टल',
    href: 'https://www.navasanganakah.com',
    host: 'www.navasanganakah.com',
    Icon: Building2,
  },
  {
    name: 'सुपरएडमिन कंसोल',
    subtitle: 'सिस्टम नियंत्रण, ग्राहक प्रबंधन एवं सेवा निगरानी',
    href: 'https://admin.nasven.com',
    host: 'admin.nasven.com',
    Icon: Crown,
  },
];

const QUICK_ROUTES = [
  { href: '/login', label: 'लॉगिन करें', note: 'ईमेल, पासवर्ड और 2FA सत्यापन', Icon: LogIn },
  { href: '/register', label: 'नया खाता बनाएँ', note: '6-अंक ईमेल कोड द्वारा त्वरित पंजीकरण', Icon: UserPlus },
  { href: '/forgot-password', label: 'पासवर्ड रीसेट', note: 'ईमेल सत्यापन कोड से पासवर्ड पुनः प्राप्त करें', Icon: KeyRound },
];

export default function HomePage() {
  const [sessionState, setSessionState] = useState<'checking' | 'signed-in' | 'signed-out'>('checking');
  const [userEmail, setUserEmail] = useState<string>('');
  const [userRole, setUserRole] = useState<string>('');
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    let active = true;
    getJson<MeResponse>('/api/v1/auth/me')
      .then((res) => {
        if (!active) return;
        const email = res?.data?.email;
        if (email) {
          setUserEmail(email);
          setUserRole(res?.data?.role || 'MEMBER');
          setSessionState('signed-in');
        } else {
          setSessionState('signed-out');
        }
      })
      .catch(() => {
        if (active) setSessionState('signed-out');
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleLogout() {
    setSigningOut(true);
    try {
      await postJson('/api/v1/auth/logout', {});
    } catch {
      // Even if gateway is offline, reset local view to signed-out
    } finally {
      setUserEmail('');
      setUserRole('');
      setSessionState('signed-out');
      setSigningOut(false);
    }
  }

  return (
    <div className="min-h-screen px-4 py-8 sm:px-6 lg:py-12">
      <div className="mx-auto w-full max-w-5xl space-y-8">
        {/* Top Brand Bar */}
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-ink-700/80 bg-ink-900/75 px-5 py-3.5 backdrop-blur-xl">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-saffron-400/40 bg-saffron-400/10 text-base font-bold text-saffron-300">
              ॐ
            </span>
            <div>
              <p className="text-sm font-bold tracking-tight text-mist-100">
                NASVEN <span className="text-saffron-400">Account</span>
              </p>
              <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-mist-400">
                Sovereign OpenID Connect 1.0 Hub
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-signal-500/30 bg-signal-500/10 px-3 py-1 text-xs font-medium text-signal-300">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              OIDC + PKCE सक्रिय
            </span>
            <Link
              href="/login"
              className="rounded-xl border border-saffron-400/40 bg-saffron-400/10 px-3.5 py-1.5 text-xs font-semibold text-saffron-300 transition hover:bg-saffron-400/20"
            >
              {sessionState === 'signed-in' ? 'खाता बदलें' : 'लॉगिन'}
            </Link>
          </div>
        </header>

        {/* Hero Identity Console */}
        <section className="relative overflow-hidden rounded-3xl border border-ink-700 bg-ink-900/85 p-6 shadow-2xl shadow-black/50 backdrop-blur-xl sm:p-10">
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-saffron-500 via-saffron-300 to-signal-400"
          />

          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <div className="inline-flex items-center gap-2 rounded-full border border-saffron-400/30 bg-saffron-400/10 px-3 py-1 text-xs font-medium text-saffron-300">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                एक पहचान, हर प्लेटफ़ॉर्म
              </div>

              <h1 className="mt-4 text-3xl font-bold leading-tight tracking-tight text-mist-100 sm:text-5xl">
                NASVEN केंद्रीय{' '}
                <span className="bg-gradient-to-r from-saffron-300 via-saffron-400 to-signal-400 bg-clip-text text-transparent">
                  OpenID केंद्र
                </span>
              </h1>

              <p className="mt-4 max-w-2xl text-sm leading-relaxed text-mist-300 sm:text-base">
                एक बार यहाँ सुरक्षित लॉगिन कीजिए — और NASVEN Jyotish, यज्ञ आश्रम, तथा
                नवसङ्गणकः के सभी स्वदेशी वेब मंचों पर बिना बार-बार पासवर्ड डाले अपने आप
                प्रवेश पाइए।
              </p>

              {/* Live Session Status Box */}
              <div className="mt-7">
                {sessionState === 'checking' ? (
                  <div className="inline-flex items-center gap-2.5 rounded-xl border border-ink-700 bg-ink-950/70 px-4 py-3 text-xs text-mist-300">
                    <span className="h-2 w-2 rounded-full bg-saffron-400 animate-pulse" />
                    केंद्रीय OpenID सत्र की स्थिति जाँची जा रही है…
                  </div>
                ) : sessionState === 'signed-in' ? (
                  <div className="rounded-2xl border border-signal-500/35 bg-signal-500/10 p-4 sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div className="flex items-start gap-3">
                        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-signal-400" aria-hidden="true" />
                        <div>
                          <p className="text-sm font-semibold text-mist-100">
                            आपका OpenID सत्र सक्रिय है
                          </p>
                          <p className="mt-0.5 font-mono text-xs text-signal-300">
                            {userEmail}
                          </p>
                          <span className="mt-1.5 inline-block rounded-md border border-signal-500/30 bg-ink-950/70 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-mist-300">
                            भूमिका: {userRole}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        <Link
                          href="/devices"
                          className="inline-flex items-center gap-1.5 rounded-xl border border-ink-600 bg-ink-950/80 px-3.5 py-2 text-xs font-semibold text-mist-100 transition hover:border-saffron-400/50"
                        >
                          <Smartphone className="h-3.5 w-3.5 text-saffron-400" aria-hidden="true" />
                          लॉगिन किए डिवाइस
                        </Link>
                        <Link
                          href="/login?prompt=login"
                          className="rounded-xl border border-ink-600 bg-ink-950/80 px-3.5 py-2 text-xs font-semibold text-mist-100 transition hover:border-saffron-400/50"
                        >
                          दूसरा खाता चुनें
                        </Link>
                        <button
                          type="button"
                          onClick={handleLogout}
                          disabled={signingOut}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-alert-400/40 bg-alert-400/10 px-3.5 py-2 text-xs font-semibold text-alert-400 transition hover:bg-alert-400/20 disabled:opacity-50"
                        >
                          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                          {signingOut ? 'लॉगआउट हो रहा है…' : 'सभी पोर्टल से लॉगआउट'}
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-3">
                    <Link
                      href="/login"
                      className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-saffron-400 to-saffron-500 px-5 py-3 text-sm font-bold text-ink-950 shadow-lg shadow-saffron-500/20 transition hover:from-saffron-300 hover:to-saffron-400"
                    >
                      <span>लॉगिन कीजिए</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                    <Link
                      href="/register"
                      className="inline-flex items-center gap-2 rounded-xl border border-ink-600 bg-ink-950/80 px-5 py-3 text-sm font-semibold text-mist-100 transition hover:border-saffron-400/50 hover:text-saffron-300"
                    >
                      <UserPlus className="h-4 w-4 text-saffron-400" aria-hidden="true" />
                      <span>नया खाता बनाएँ</span>
                    </Link>
                    <Link
                      href="/forgot-password"
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-mist-300 underline decoration-ink-600 underline-offset-4 transition hover:text-saffron-300"
                    >
                      पासवर्ड रीसेट करें
                    </Link>
                  </div>
                )}
              </div>
            </div>

            <div className="hidden justify-center lg:col-span-4 lg:flex">
              <div className="relative h-52 w-52">
                <SacredOrbit className="h-full w-full text-saffron-300" />
              </div>
            </div>
          </div>
        </section>

        {/* Connected Portals Grid */}
        <section aria-labelledby="connected-portals-heading" className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
            <h2 id="connected-portals-heading" className="text-lg font-bold text-mist-100">
              एकल साइन-ऑन (SSO) से जुड़े पोर्टल
            </h2>
            <span className="text-xs text-mist-400">
              किसी भी पोर्टल पर जाकर सीधे सेवा प्रारंभ करें
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {PORTALS.map(({ name, subtitle, href, host, Icon }) => (
              <a
                key={host}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex flex-col justify-between rounded-2xl border border-ink-700/80 bg-ink-900/70 p-5 backdrop-blur-md transition hover:-translate-y-0.5 hover:border-saffron-400/45 hover:bg-ink-800/75"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-saffron-400/30 bg-saffron-400/10 text-saffron-300">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <ExternalLink className="h-4 w-4 text-mist-400 transition group-hover:text-saffron-300" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-mist-100 group-hover:text-saffron-200">
                    {name}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-mist-400">
                    {subtitle}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-ink-700/70 pt-3 font-mono text-[11px] text-mist-400">
                  <span>{host}</span>
                  <span className="text-signal-400">प्रवेश →</span>
                </div>
              </a>
            ))}
          </div>
        </section>

        {/* Direct Account Workflows */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {QUICK_ROUTES.map(({ href, label, note, Icon }) => (
            <Link
              key={href}
              href={href}
              className="group flex items-start gap-3.5 rounded-2xl border border-ink-700/70 bg-ink-900/60 p-4 transition hover:border-signal-500/40 hover:bg-ink-800/70"
            >
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-signal-500/30 bg-signal-500/10 text-signal-300">
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-mist-100 group-hover:text-signal-300">
                  {label}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-mist-400">{note}</p>
              </div>
            </Link>
          ))}
        </section>

        <footer className="border-t border-ink-700/60 pt-5 text-center text-xs text-mist-400">
          NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED · CIN: U62011MP2026OPC087708 · NASVEN Sovereign Identity
        </footer>
      </div>
    </div>
  );
}
