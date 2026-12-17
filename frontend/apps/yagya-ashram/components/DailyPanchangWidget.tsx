'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Yagya Ashram Sovereign Portal — Real-Time Astronomical Panchang & Muhurat Widget
 */

import React, { useState, useMemo, useSyncExternalStore } from 'react';
import { Calendar, Sun, Moon, Flame, Sparkles } from 'lucide-react';
import { computeDailyPanchang, toHindiDigits } from '@/lib/panchang-calc';
import { ResearchOutputNotice } from '@/components/ResearchOutputNotice';

const subscribeToClient = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

function PanchangHeading() {
  return (
    <div className="text-center max-w-2xl mx-auto mb-10 space-y-3">
      <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-semibold">
        <Sparkles className="w-3.5 h-3.5 text-amber-400" />
        <span>प्रत्यक्ष वैदिक काल-गणना</span>
      </div>
      <h2 className="text-balance font-serif text-3xl sm:text-4xl font-bold text-foreground tracking-wide">
        दैनिक पंचांग एवं हवन मुहूर्त
      </h2>
      <p className="text-xs sm:text-sm text-slate-300">
        शास्त्रानुसार नित्य अग्निहोत्र एवं काम्य अनुष्ठान सदैव शुभ लग्न, नक्षत्र एवं
        अग्निवास का सम्यक विचार करके ही किए जाने चाहिए।
      </p>
    </div>
  );
}

export function DailyPanchangWidget() {
  // The server snapshot renders a skeleton, so static HTML never contains a
  // stale build-time date. The client snapshot switches to the real date.
  const isClient = useSyncExternalStore(subscribeToClient, getClientSnapshot, getServerSnapshot);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);

  const activeDate = useMemo(
    () => selectedDate ?? (isClient ? new Date() : null),
    [selectedDate, isClient],
  );

  const panchang = useMemo(
    () => (activeDate ? computeDailyPanchang(activeDate) : null),
    [activeDate],
  );

  const isToday = useMemo(() => {
    if (!activeDate) return false;
    const now = new Date();
    return (
      activeDate.getDate() === now.getDate() &&
      activeDate.getMonth() === now.getMonth() &&
      activeDate.getFullYear() === now.getFullYear()
    );
  }, [activeDate]);

  const handleDateChange = (daysOffset: number) => {
    if (!activeDate) return;
    const nextDate = new Date(activeDate);
    nextDate.setDate(nextDate.getDate() + daysOffset);
    setSelectedDate(nextDate);
  };

  const handleResetToday = () => setSelectedDate(null);

  if (!panchang) {
    return (
      <section id="panchang" className="py-20 bg-gradient-to-b from-background via-surface-2 to-background relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <PanchangHeading />
          <div className="max-w-4xl mx-auto rounded-3xl bg-surface border border-amber-500/30 p-6 sm:p-10 shadow-2xl animate-pulse">
            <div className="h-12 w-56 rounded-xl bg-slate-800/80" />
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 my-8">
              {[0, 1, 2, 3].map((item) => (
                <div key={item} className="h-20 rounded-xl bg-slate-900/70 border border-slate-800" />
              ))}
            </div>
            <div className="h-24 rounded-2xl bg-slate-900/50 border border-slate-800" />
          </div>
        </div>
      </section>
    );
  }

  return (
    <section id="panchang" className="py-20 bg-gradient-to-b from-background via-surface-2 to-background relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <PanchangHeading />

        <div className="max-w-4xl mx-auto rounded-3xl bg-surface border border-amber-500/30 p-6 sm:p-10 shadow-2xl relative overflow-hidden">
          {/* Top Date Header & Navigation */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-slate-800 gap-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
                <Calendar className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-sm sm:text-base font-bold text-amber-300">{panchang.dateStr}</p>
                  {isToday && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-mono border border-emerald-500/30">
                      आज
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-400 font-serif">{panchang.samvat}</p>
              </div>
            </div>

            {/* Date Switcher Controls */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => handleDateChange(-1)}
                className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 hover:border-amber-500/40 text-slate-300 text-xs hover:text-foreground transition cursor-pointer"
                title="पिछला दिन"
              >
                ← पूर्व दिवस
              </button>
              {!isToday && (
                <button
                  onClick={handleResetToday}
                  className="px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/40 text-amber-300 text-xs font-semibold hover:bg-amber-500 hover:text-accent-contrast transition cursor-pointer"
                >
                  आज का दिन
                </button>
              )}
              <button
                onClick={() => handleDateChange(1)}
                className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 hover:border-amber-500/40 text-slate-300 text-xs hover:text-foreground transition cursor-pointer"
                title="अगला दिन"
              >
                आगामी दिवस →
              </button>
            </div>
          </div>

          {/* 4 Pillars of Panchang */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 my-8">
            <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800">
              <span className="text-[10px] font-mono text-slate-400 block mb-1">तिथि</span>
              <p className="text-xs sm:text-sm font-bold text-slate-100">{panchang.tithi}</p>
              <span className="text-[10px] text-amber-300/80 block mt-1">
                {panchang.tithiPaksha} • तिथि सं. {toHindiDigits(panchang.tithiNumber)}
              </span>
            </div>
            <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800">
              <span className="text-[10px] font-mono text-slate-400 block mb-1">नक्षत्र</span>
              <p className="text-xs sm:text-sm font-bold text-amber-400">{panchang.nakshatra}</p>
              <span className="text-[10px] text-slate-400 block mt-1">{panchang.nakshatraDeity}</span>
            </div>
            <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800">
              <span className="text-[10px] font-mono text-slate-400 block mb-1">योग</span>
              <p className="text-xs sm:text-sm font-bold text-slate-100">{panchang.yoga}</p>
              <span className={`text-[10px] block mt-1 ${panchang.isYogaAuspicious ? 'text-emerald-400/90' : 'text-rose-400/90'}`}>
                {panchang.isYogaAuspicious ? 'शुभ प्रभाव' : 'अशुभ प्रभाव'}
              </span>
            </div>
            <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800">
              <span className="text-[10px] font-mono text-slate-400 block mb-1">करण</span>
              <p className="text-xs sm:text-sm font-bold text-slate-100">{panchang.karana}</p>
              <span className={`text-[10px] block mt-1 ${panchang.isKaranaAuspicious ? 'text-slate-400' : 'text-rose-400/90'}`}>
                {panchang.isKaranaAuspicious ? 'कार्य सिद्धि' : 'भद्रा — अशुभ'}
              </span>
            </div>
          </div>

          {/* Agni-Vaas Special Callout */}
          <div className="p-4 rounded-2xl bg-gradient-to-r from-orange-950/40 via-amber-950/30 to-transparent border border-orange-500/30 flex items-start gap-3.5 mb-6">
            <div className={`p-2 rounded-xl shrink-0 ${panchang.isAgniAuspicious ? 'bg-emerald-500/20 text-emerald-400' : 'bg-orange-500/20 text-orange-400'}`}>
              <Flame className="w-5 h-5 animate-pulse" />
            </div>
            <div className="flex-grow">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-xs font-bold text-orange-300">
                  अग्निवास विचार:
                </p>
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${panchang.isAgniAuspicious ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'}`}>
                  {panchang.agnivasStatus}
                </span>
              </div>
              <p className="text-xs text-slate-200 mt-1">{panchang.agnivasDesc}</p>
              <p className="text-[10px] text-amber-200/60 mt-1.5 italic font-serif">
                “होमे च सर्वकार्येषु अग्निवासो विधीयते। पृथिव्यां वर्तते वह्निः सर्वसिद्धिकरो भवेत्॥”
              </p>
            </div>
          </div>

          {/* Muhurat Timing Badges */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-800/80">
            <div className="flex items-center gap-3.5 p-4 rounded-xl bg-slate-900/40 border border-slate-800">
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 shrink-0">
                <Sun className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] uppercase font-mono text-slate-400 block">प्रातः अग्निहोत्र वेला:</span>
                <p className="text-xs font-bold text-slate-100 mt-0.5">{panchang.pratahHavanStr}</p>
                <span className="text-[10px] text-amber-400/80">{panchang.sunriseStr}</span>
              </div>
            </div>
            <div className="flex items-center gap-3.5 p-4 rounded-xl bg-slate-900/40 border border-slate-800">
              <div className="w-10 h-10 rounded-xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-400 shrink-0">
                <Moon className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] uppercase font-mono text-slate-400 block">सायं अग्निहोत्र वेला:</span>
                <p className="text-xs font-bold text-slate-100 mt-0.5">{panchang.sayamHavanStr}</p>
                <span className="text-[10px] text-sky-400/80">{panchang.sunsetStr}</span>
              </div>
            </div>
          </div>

          <ResearchOutputNotice />
        </div>
      </div>
    </section>
  );
}
