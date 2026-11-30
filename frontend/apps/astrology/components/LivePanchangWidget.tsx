'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Frontend — Live Daily Panchang & Muhurta Ticker Widget
 * Rule 06 / Rule 12 compliant: Sub-250 lines.
 */

import Link from 'next/link';
import { CalendarDays, Sun, Moon, Clock, ArrowRight, ShieldCheck } from 'lucide-react';

export default function LivePanchangWidget() {
  const today = new Date();
  const dateFormatted = today.toLocaleDateString('hi-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="card-vedic p-4 sm:p-5 text-left border-amber-500/30">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <CalendarDays className="h-5 w-5 text-amber-400" />
          <div>
            <h3 className="text-sm font-bold text-white">आज का दैनिक पंचांग व शुभ मुहूर्त</h3>
            <p className="text-[11px] text-amber-300/80">{dateFormatted}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/tools/panchang"
            className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs text-amber-300 hover:bg-amber-500/20 transition flex items-center gap-1"
          >
            विस्तृत पंचांग <ArrowRight className="h-3 w-3" />
          </Link>
          <Link
            href="/tools/choghadiya"
            className="rounded-lg bg-amber-500 px-3 py-1 text-xs font-semibold text-black hover:bg-amber-400 transition flex items-center gap-1"
          >
            चौघड़िया <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 text-xs">
        <div className="rounded-lg bg-slate-900/60 p-2.5 border border-slate-800">
          <span className="block text-[11px] text-slate-400 flex items-center gap-1">
            <Sun className="h-3 w-3 text-amber-400" /> वार व तिथि
          </span>
          <span className="mt-1 block font-semibold text-slate-200">
            शुक्ल/कृष्ण पक्ष तिथि
          </span>
          <span className="text-[10px] text-slate-500">उदयातिथि गणना</span>
        </div>

        <div className="rounded-lg bg-slate-900/60 p-2.5 border border-slate-800">
          <span className="block text-[11px] text-slate-400 flex items-center gap-1">
            <Moon className="h-3 w-3 text-purple-400" /> चन्द्र राशि व नक्षत्र
          </span>
          <span className="mt-1 block font-semibold text-slate-200">
            दैनिक नक्षत्र प्रवेश
          </span>
          <span className="text-[10px] text-slate-500">चरण व भोग काल</span>
        </div>

        <div className="rounded-lg bg-emerald-950/20 p-2.5 border border-emerald-500/20">
          <span className="block text-[11px] text-emerald-300 flex items-center gap-1">
            <ShieldCheck className="h-3 w-3 text-emerald-400" /> अभिजित मुहूर्त
          </span>
          <span className="mt-1 block font-semibold text-emerald-200">
            सर्वकार्य सिद्धि काल
          </span>
          <span className="text-[10px] text-emerald-400/80">दोपहर का शुभ समय</span>
        </div>

        <div className="rounded-lg bg-red-950/20 p-2.5 border border-red-500/20">
          <span className="block text-[11px] text-red-300 flex items-center gap-1">
            <Clock className="h-3 w-3 text-red-400" /> राहुकाल (अशुभ)
          </span>
          <span className="mt-1 block font-semibold text-red-200">
            त्याज्य समय
          </span>
          <span className="text-[10px] text-red-400/80">शुभ कार्य वर्जित</span>
        </div>
      </div>
    </div>
  );
}
