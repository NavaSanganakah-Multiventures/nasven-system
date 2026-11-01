'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Yagya Ashram Sovereign Portal — Daily Panchang & Havan Muhurat Widget
 */

import React, { useState, useEffect } from 'react';
import { Calendar, Sun, Moon, Flame, Clock, Sparkles } from 'lucide-react';

export function DailyPanchangWidget() {
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  const dateStr = now.toLocaleDateString('hi-IN', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const panchangData = {
    samvat: 'विक्रम संवत २०८३ • कालयुक्त संवत्सर',
    ayana: 'सूर्य उत्तरायण • वसंत/ग्रीष्म ऋतु',
    tithi: 'शुक्ल पक्ष • एकादशी तिथि (सर्वकल्याणकारी)',
    nakshatra: 'रोहिणी नक्षत्र (ब्रह्म देव अधिपति)',
    yoga: 'सिद्धि योग (सर्व-कार्य सिद्धिदायक)',
    karana: 'वणिज करण',
    agnivas: 'पृथ्वी पर वास (हवन एवं यज्ञ हेतु अति-शुभ एवं मंगलकारी)',
    pratahHavan: 'प्रातः ०६:१२ से ०७:४५ तक (सूर्योदय काल)',
    sayamHavan: 'सायं ०६:३५ से ०७:२० तक (गोधूलि वेला)',
  };

  return (
    <section id="panchang" className="py-20 bg-gradient-to-b from-[#080c16] via-[#0b101e] to-[#080c16] relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-12 space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>वैदिक काल-गणना</span>
          </div>
          <h2 className="font-serif text-3xl sm:text-4xl font-bold text-white tracking-wide">
            दैनिक पंचांग एवं यज्ञ-हवन मुहूर्त
          </h2>
          <p className="text-xs sm:text-sm text-slate-400">
            शास्त्रानुसार अग्निहोत्र एवं अनुष्ठान सदैव शुभ लग्न, अग्निवास एवं वेला का विचार
            करके ही संपन्न किए जाने चाहिए।
          </p>
        </div>

        <div className="max-w-4xl mx-auto rounded-3xl bg-[#090e1c] border border-amber-500/30 p-6 sm:p-10 shadow-2xl relative overflow-hidden">
          {/* Top Date Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-slate-800 gap-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
                <Calendar className="w-6 h-6" />
              </div>
              <div>
                <p className="text-sm font-bold text-amber-300">{dateStr}</p>
                <p className="text-xs text-slate-400 font-serif">{panchangData.samvat}</p>
              </div>
            </div>
            <div className="text-left sm:text-right">
              <span className="inline-block px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-semibold">
                अग्निहोत्र वेला अनुकूल
              </span>
              <p className="text-[11px] text-slate-400 mt-1 font-sans">{panchangData.ayana}</p>
            </div>
          </div>

          {/* 4 Pillars of Panchang */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 my-8">
            <div className="p-4 rounded-xl bg-slate-900/50 border border-slate-800">
              <span className="text-[10px] font-mono text-slate-400 block mb-1">तिथि</span>
              <p className="text-xs sm:text-sm font-bold text-slate-100">{panchangData.tithi}</p>
            </div>
            <div className="p-4 rounded-xl bg-slate-900/50 border border-slate-800">
              <span className="text-[10px] font-mono text-slate-400 block mb-1">नक्षत्र</span>
              <p className="text-xs sm:text-sm font-bold text-amber-400">{panchangData.nakshatra}</p>
            </div>
            <div className="p-4 rounded-xl bg-slate-900/50 border border-slate-800">
              <span className="text-[10px] font-mono text-slate-400 block mb-1">योग</span>
              <p className="text-xs sm:text-sm font-bold text-slate-100">{panchangData.yoga}</p>
            </div>
            <div className="p-4 rounded-xl bg-slate-900/50 border border-slate-800">
              <span className="text-[10px] font-mono text-slate-400 block mb-1">करण</span>
              <p className="text-xs sm:text-sm font-bold text-slate-100">{panchangData.karana}</p>
            </div>
          </div>

          {/* Agni-Vaas Special Callout */}
          <div className="p-4 rounded-2xl bg-gradient-to-r from-orange-950/40 via-amber-950/30 to-transparent border border-orange-500/30 flex items-start gap-3.5 mb-6">
            <div className="p-2 rounded-xl bg-orange-500/20 text-orange-400 shrink-0">
              <Flame className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-bold text-orange-300">अग्निवास विचार (Agni-Vaas Calculation):</p>
              <p className="text-xs text-slate-200 mt-0.5">{panchangData.agnivas}</p>
              <p className="text-[10px] text-slate-400 mt-1 italic font-serif">
                “होमे च सर्वकार्येषु अग्निवासो विधीयते। पृथिव्यां वर्तते वह्निः सर्वसिद्धिकरो भवेत्॥”
              </p>
            </div>
          </div>

          {/* Muhurat Timing Badges */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-800/80">
            <div className="flex items-center gap-3 p-3.5 rounded-xl bg-slate-900/30 border border-slate-800">
              <Sun className="w-5 h-5 text-amber-400 shrink-0" />
              <div>
                <span className="text-[10px] uppercase font-mono text-slate-400">प्रातः अग्निहोत्र मुहूर्त:</span>
                <p className="text-xs font-bold text-slate-100">{panchangData.pratahHavan}</p>
              </div>
            </div>
            <div className="flex items-center gap-3 p-3.5 rounded-xl bg-slate-900/30 border border-slate-800">
              <Moon className="w-5 h-5 text-sky-400 shrink-0" />
              <div>
                <span className="text-[10px] uppercase font-mono text-slate-400">सायं अग्निहोत्र मुहूर्त:</span>
                <p className="text-xs font-bold text-slate-100">{panchangData.sayamHavan}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
