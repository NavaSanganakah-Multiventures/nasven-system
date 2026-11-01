'use client';

// Astrology NASA — Landing page (Hindi hero + tools grid + live API status)

import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  Sparkles,
  Orbit,
  Moon,
  CalendarDays,
  HeartHandshake,
  Flower2,
  CloudRain,
  Search,
  Hash,
  TrendingUp,
} from 'lucide-react';
import { listPlans } from '@/lib/tools';
import type { PlanRow } from '@/lib/types';

const TOOLS = [
  { href: '/tools/astro', icon: Orbit, title: 'कुंडली व ग्रह', desc: 'ग्रह स्थिति, राशि, नक्षत्र, भाव + SVG कुंडली चक्र' },
  { href: '/tools/dasha', icon: Moon, title: 'दशा गणना', desc: 'विम्शोत्तरी, अष्टोत्तरी, योगिनी — 5 स्तर वृक्ष' },
  { href: '/tools/panchang', icon: CalendarDays, title: 'पंचांग', desc: 'तिथि, नक्षत्र, योग, करण, वार, सूर्योदय' },
  { href: '/tools/matchmaking', icon: HeartHandshake, title: 'कुंडली मिलान', desc: 'अष्टकूट गुण मिलान + गहन सिनेस्ट्री' },
  { href: '/tools/muhurat', icon: Flower2, title: 'विवाह मुहूर्त', desc: 'दिन-वार शुभ/अशुभ, खरमास, भद्रा, लग्न शुद्धि' },
  { href: '/tools/weather', icon: CloudRain, title: 'वैदिक मौसम', desc: 'मेघ गर्भ वर्षा संभावना + सप्त नाड़ी चक्र' },
  { href: '/tools/transit', icon: TrendingUp, title: 'गोचर व संक्रांति', desc: 'ग्रह प्रवेश, गोचर फल, संक्रांति काल' },
  { href: '/tools/reverse', icon: Search, title: 'विपरीत गणना', desc: 'नष्ट जातक — राशि से जन्म काल खोज' },
  { href: '/tools/numerology', icon: Hash, title: 'अंक ज्योतिष', desc: 'मूलांक, भाग्यांक, नामांक' },
];

export default function HomePage() {
  const [plans, setPlans] = useState<PlanRow[]>([]);
  const [apiUp, setApiUp] = useState<boolean | null>(null);

  useEffect(() => {
    listPlans().then((res) => {
      if (res.success && res.data) {
        setPlans(res.data.plans);
        setApiUp(true);
      } else {
        setApiUp(false);
      }
    });
  }, []);

  return (
    <main className="mx-auto max-w-7xl px-4">
      {/* Hero */}
      <section className="py-16 text-center">
        <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-4 py-1.5 text-xs text-amber-300">
          <Sparkles className="h-3.5 w-3.5" /> 100% हमारा अपना सर्वर • अपना गणित • कोई बाहरी निर्भरता नहीं
        </div>
        <h1 className="mx-auto max-w-3xl text-4xl font-bold leading-tight text-white md:text-5xl">
          वैदिक ज्योतिष का <span className="text-amber-400">अपना गणना मंच</span>
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-slate-400">
          कुंडली, दशा, पंचांग, मिलान, मुहूर्त और वैदिक मौसम — सब कुछ NASVEN के अपने VPS पर,
          अपने PostgreSQL पर। गणना इंजन को भविष्य में हमारी अलग गणित सेवा से बदला जा सकेगा।
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link
            href="/tools"
            className="rounded-xl bg-amber-500 px-6 py-3 text-sm font-semibold text-black transition hover:bg-amber-400"
          >
            गणना शुरू करें →
          </Link>
          <Link
            href="/register"
            className="rounded-xl border border-amber-500/40 px-6 py-3 text-sm text-amber-300 transition hover:bg-amber-500/10"
          >
            निःशुल्क पंजीकरण
          </Link>
        </div>

        {/* API status */}
        <div className="mx-auto mt-8 inline-flex items-center gap-2 rounded-full border border-slate-700 bg-slate-900/60 px-4 py-2 text-xs text-slate-300">
          <span className={`h-2 w-2 rounded-full ${apiUp === null ? 'bg-slate-500' : apiUp ? 'bg-emerald-400' : 'bg-red-500'}`} />
          {apiUp === null ? 'API स्थिति जाँच रहे हैं…' : apiUp ? 'गणना API सक्रिय है' : 'गणना API उपलब्ध नहीं है'}
        </div>
      </section>

      {/* Tools grid */}
      <section className="pb-10">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {TOOLS.map((t) => (
            <Link
              key={t.href}
              href={t.href}
              className="group rounded-xl border border-slate-800 bg-slate-900/40 p-5 transition hover:border-amber-500/40 hover:bg-slate-900/70"
            >
              <t.icon className="mb-3 h-6 w-6 text-amber-400" />
              <h3 className="mb-1 font-semibold text-white group-hover:text-amber-300">{t.title}</h3>
              <p className="text-xs leading-relaxed text-slate-400">{t.desc}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* Plans */}
      {plans.length > 0 && (
        <section className="pb-16">
          <h2 className="mb-6 text-center text-xl font-bold text-white">योजनाएँ</h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {plans.map((p) => (
              <div
                key={p.name}
                className={`rounded-xl border p-6 text-center ${
                  p.name === 'pro'
                    ? 'border-amber-500/50 bg-amber-500/5'
                    : 'border-slate-800 bg-slate-900/40'
                }`}
              >
                <h3 className="mb-1 text-lg font-bold capitalize text-white">{p.name}</h3>
                <p className="mb-3 text-2xl font-bold text-amber-400">
                  {Number(p.price_inr) < 0 ? 'अनुकूलित' : Number(p.price_inr) === 0 ? 'निःशुल्क' : `₹${p.price_inr}/माह`}
                </p>
                <p className="text-xs text-slate-400">
                  डैशबोर्ड: {p.dashboard_limit.toLocaleString('hi-IN')} गणनाएँ/माह
                </p>
                <p className="text-xs text-slate-400">API: {p.api_limit.toLocaleString('hi-IN')} कॉल/माह</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}