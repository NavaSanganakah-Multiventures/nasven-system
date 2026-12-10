'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Frontend â€” Acharya Consultation Spotlight Banner
 * Rule 06 / Rule 12 compliant: Sub-250 lines.
 */

import Link from 'next/link';
import { Sparkles, PhoneCall, CheckCircle2, Shield, CalendarCheck } from 'lucide-react';

export default function ConsultationBanner() {
  return (
    <section className="my-12 sm:my-16 rounded-2xl border border-amber-500/40 bg-gradient-to-br from-amber-950/30 via-slate-900/90 to-[#070a14] p-6 sm:p-8 lg:p-10 shadow-2xl relative overflow-hidden">
      {/* Decorative Aura */}
      <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-amber-500/10 blur-3xl pointer-events-none" />
      <div className="absolute -left-20 -bottom-20 h-64 w-64 rounded-full bg-purple-500/10 blur-3xl pointer-events-none" />

      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left Column: Heading and Description */}
        <div className="lg:col-span-7 space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3.5 py-1 text-xs text-amber-300">
            <Sparkles className="h-3.5 w-3.5" />
            à¤ªà¥à¤°à¤¾à¤®à¤¾à¤£à¤¿à¤• à¤µà¥ˆà¤¦à¤¿à¤• à¤œà¥à¤¯à¥‹à¤¤à¤¿à¤· à¤ªà¤°à¤¾à¤®à¤°à¥à¤¶
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white leading-tight">
            à¤†à¤šà¤¾à¤°à¥à¤¯ à¤ªà¤‚à¤¡à¤¿à¤¤ à¤§à¥€à¤°à¥‡à¤‚à¤¦à¥à¤° à¤¤à¥à¤°à¤¿à¤ªà¤¾à¤ à¥€ à¤œà¥€ à¤¸à¥‡{' '}
            <span className="text-amber-400">à¤¸à¥€à¤§à¤¾ à¤µà¥à¤¯à¤•à¥à¤¤à¤¿à¤—à¤¤ à¤ªà¤°à¤¾à¤®à¤°à¥à¤¶</span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            à¤œà¤¨à¥à¤®à¤ªà¤¤à¥à¤°à¤¿à¤•à¤¾ à¤•à¥‡ à¤¯à¥‹à¤—à¥‹à¤‚, à¤®à¤¹à¤¾à¤¦à¤¶à¤¾, à¤¸à¤¾à¤¢à¤¼à¥‡ à¤¸à¤¾à¤¤à¥€, à¤µà¤¿à¤µà¤¾à¤¹, à¤•à¤°à¤¿à¤¯à¤° à¤µ à¤œà¥€à¤µà¤¨-à¤¦à¤¿à¤¶à¤¾ à¤•à¤¾ à¤¶à¤¾à¤¸à¥à¤¤à¥à¤°à¥€à¤¯ à¤µ à¤•à¤¾à¤²-à¤µà¤¿à¤§à¤¾à¤¨-à¤¶à¤¾à¤¸à¥à¤¤à¥à¤°
            à¤†à¤§à¤¾à¤°à¤¿à¤¤ à¤µà¤¿à¤¶à¥à¤²à¥‡à¤·à¤£à¥¤ à¤¶à¥‚à¤¨à¥à¤¯ à¤­à¥à¤°à¤® â€” à¤•à¥‡à¤µà¤² à¤ªà¥à¤°à¤¾à¤®à¤¾à¤£à¤¿à¤• à¤…à¤§à¥à¤¯à¤¯à¤¨, à¤¸à¥à¤µà¤¾à¤§à¥à¤¯à¤¾à¤¯ à¤à¤µà¤‚ à¤¨à¥ˆà¤¤à¤¿à¤• à¤œà¥€à¤µà¤¨-à¤…à¤¨à¥à¤¶à¤¾à¤¸à¤¨ à¤®à¤¾à¤°à¥à¤—à¤¦à¤°à¥à¤¶à¤¨à¥¤
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 text-xs text-slate-200">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
              <span>à¤ªà¤¾à¤°à¤¾à¤¶à¤°à¥€ à¤µ à¤œà¥ˆà¤®à¤¿à¤¨à¥€ à¤¸à¥‚à¤•à¥à¤·à¥à¤® à¤µà¤¿à¤¶à¥à¤²à¥‡à¤·à¤£</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
              <span>à¤¶à¥à¤­ à¤®à¥à¤¹à¥‚à¤°à¥à¤¤ à¤µ à¤•à¤¾à¤²-à¤µà¤¿à¤§à¤¾à¤¨-à¤¶à¤¾à¤¸à¥à¤¤à¥à¤° à¤ªà¤°à¤¾à¤®à¤°à¥à¤¶</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
              <span>à¤‘à¤¡à¤¿à¤¯à¥‹ / à¤µà¥€à¤¡à¤¿à¤¯à¥‹ à¤²à¤¾à¤‡à¤µ à¤ªà¤°à¤¾à¤®à¤°à¥à¤¶ à¤¸à¥à¤²à¥‰à¤Ÿ</span>
            </div>
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-amber-400 shrink-0" />
              <span>100% à¤—à¥‹à¤ªà¤¨à¥€à¤¯ à¤µ à¤µà¥à¤¯à¤•à¥à¤¤à¤¿à¤—à¤¤ à¤ªà¤°à¤¾à¤®à¤°à¥à¤¶</span>
            </div>
          </div>
        </div>

        {/* Right Column: Quick Action Card */}
        <div className="lg:col-span-5 card-vedic p-5 sm:p-6 text-center border-amber-500/30 bg-slate-900/90">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/20 text-amber-400">
            <PhoneCall className="h-6 w-6" />
          </div>
          <h3 className="text-base font-bold text-white">à¤…à¤ªà¥‰à¤‡à¤‚à¤Ÿà¤®à¥‡à¤‚à¤Ÿ à¤¸à¥à¤²à¥‰à¤Ÿ à¤¬à¥à¤• à¤•à¤°à¥‡à¤‚</h3>
          <p className="mt-1 text-xs text-slate-400">
            à¤‘à¤¨à¤²à¤¾à¤‡à¤¨ à¤¸à¥à¤²à¥‰à¤Ÿ à¤šà¥à¤¨à¥‡à¤‚, à¤œà¤¨à¥à¤® à¤µà¤¿à¤µà¤°à¤£ à¤­à¤°à¥‡à¤‚ à¤”à¤° à¤¨à¤¿à¤°à¥à¤§à¤¾à¤°à¤¿à¤¤ à¤¸à¤®à¤¯ à¤ªà¤° à¤¸à¥€à¤§à¤¾ à¤¸à¤‚à¤ªà¤°à¥à¤• à¤•à¤°à¥‡à¤‚à¥¤
          </p>

          <div className="mt-5 space-y-2.5">
            <Link
              href="/consult"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 py-3 text-xs sm:text-sm font-bold text-black shadow-lg hover:from-amber-400 hover:to-amber-500 transition"
            >
              <CalendarCheck className="h-4 w-4" />
              à¤ªà¤°à¤¾à¤®à¤°à¥à¤¶ à¤…à¤ªà¥‰à¤‡à¤‚à¤Ÿà¤®à¥‡à¤‚à¤Ÿ à¤¬à¥à¤• à¤•à¤°à¥‡à¤‚
            </Link>
            <Link
              href="/console"
              className="block w-full rounded-xl border border-slate-700 py-2.5 text-xs text-slate-300 hover:border-slate-500 hover:text-white transition"
            >
              à¤…à¤ªà¤¨à¥‡ à¤ªà¥‚à¤°à¥à¤µ à¤¬à¥à¤• à¤¸à¥à¤²à¥‰à¤Ÿ à¤•à¥€ à¤¸à¥à¤¥à¤¿à¤¤à¤¿ à¤¦à¥‡à¤–à¥‡à¤‚ â†’
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
