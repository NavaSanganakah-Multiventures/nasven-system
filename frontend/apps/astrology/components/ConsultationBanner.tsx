'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Frontend — Acharya Consultation Spotlight Banner
 * Rule 06 / Rule 12 compliant: Sub-250 lines.
 */

import Link from 'next/link';
import { Sparkles, PhoneCall, CheckCircle2, Shield, CalendarCheck } from 'lucide-react';

export default function ConsultationBanner() {
  return (
    <section className="my-12 sm:my-16 rounded-2xl border border-amber-500/40 bg-gradient-to-br from-amber-950/30 via-surface/90 to-background p-6 sm:p-8 lg:p-10 shadow-2xl relative overflow-hidden">
      {/* Decorative Aura */}
      <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-amber-500/10 blur-3xl pointer-events-none" />
      <div className="absolute -left-20 -bottom-20 h-64 w-64 rounded-full bg-purple-500/10 blur-3xl pointer-events-none" />

      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left Column: Heading and Description */}
        <div className="lg:col-span-7 space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3.5 py-1 text-xs text-amber-300">
            <Sparkles className="h-3.5 w-3.5" />
            प्रामाणिक वैदिक ज्योतिष परामर्श
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-foreground leading-tight">
            आचार्य पंडित धीरेंद्र त्रिपाठी जी से{' '}
            <span className="text-amber-400">सीधा व्यक्तिगत परामर्श</span>
          </h2>
          <p className="text-xs sm:text-sm text-text-soft leading-relaxed">
            जन्मपत्रिका के योगों, महादशा, साढ़े साती, विवाह, करियर व जीवन-दिशा का शास्त्रीय व काल-विधान-शास्त्र
            आधारित विश्लेषण। शून्य भ्रम — केवल प्रामाणिक अध्ययन, स्वाध्याय एवं नैतिक जीवन-अनुशासन मार्गदर्शन।
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 text-xs text-foreground">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
              <span>पाराशरी व जैमिनी सूक्ष्म विश्लेषण</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
              <span>शुभ मुहूर्त व काल-विधान-शास्त्र परामर्श</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
              <span>ऑडियो / वीडियो लाइव परामर्श स्लॉट</span>
            </div>
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-amber-400 shrink-0" />
              <span>100% गोपनीय व व्यक्तिगत परामर्श</span>
            </div>
          </div>
        </div>

        {/* Right Column: Quick Action Card */}
        <div className="lg:col-span-5 card-vedic p-5 sm:p-6 text-center border-amber-500/30 bg-surface/90">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/20 text-amber-400">
            <PhoneCall className="h-6 w-6" />
          </div>
          <h3 className="text-base font-bold text-foreground">अपॉइंटमेंट स्लॉट बुक करें</h3>
          <p className="mt-1 text-xs text-muted">
            ऑनलाइन स्लॉट चुनें, जन्म विवरण भरें और निर्धारित समय पर सीधा संपर्क करें।
          </p>

          <div className="mt-5 space-y-2.5">
            <Link
              href="https://consult.astro.nasven.com"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 py-3 text-xs sm:text-sm font-bold text-accent-contrast shadow-lg hover:from-amber-400 hover:to-amber-500 transition"
            >
              <CalendarCheck className="h-4 w-4" />
              परामर्श अपॉइंटमेंट बुक करें
            </Link>
            <Link
              href="/dashboard"
              className="block w-full rounded-xl border border-line-strong py-2.5 text-xs text-text-soft hover:border-muted hover:text-foreground transition"
            >
              अपने पूर्व बुक स्लॉट की स्थिति देखें →
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
