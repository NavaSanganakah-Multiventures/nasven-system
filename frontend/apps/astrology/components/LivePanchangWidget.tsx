'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Frontend — Live Daily Panchang & Muhurta Ticker Widget
 * Fetches today's live astronomical Panchang via calcPanchang().
 * Rule 06 / Rule 12 compliant: Sub-250 lines.
 */

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { CalendarDays, Sun, Moon, Clock, ArrowRight, Sunrise, Compass } from 'lucide-react';
import { calcPanchang } from '@/lib/tools';
import { DEFAULT_DELHI_COORDS, getIstDateInfo } from '@/lib/seo';
import type { PanchangResult } from '@/lib/types';

export default function LivePanchangWidget() {
  const [panchang, setPanchang] = useState<PanchangResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [dateFormatted, setDateFormatted] = useState('');

  useEffect(() => {
    let cancelled = false;
    const now = new Date();
    const istInfo = getIstDateInfo(now);
    setDateFormatted(`${istInfo.weekdayHindi}, ${istInfo.hindiDate}`);

    const { year, month, day } = istInfo;
    const istParts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(now);
    const hour = Number(istParts.find((p) => p.type === 'hour')?.value ?? '6');
    const minute = Number(istParts.find((p) => p.type === 'minute')?.value ?? '0');

    calcPanchang({
      year,
      month,
      day,
      hour,
      minute,
      ...DEFAULT_DELHI_COORDS,
    })
      .then((res) => {
        if (!cancelled && res.success && res.data) {
          setPanchang(res.data);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="card-vedic p-4 sm:p-5 text-left border-amber-500/30">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <CalendarDays className="h-5 w-5 text-amber-400" />
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              आज का दैनिक पंचांग व शुभ काल
              {loading && <span className="text-[10px] text-amber-400 animate-pulse">(गणना जारी...)</span>}
            </h3>
            <p className="text-[11px] text-amber-300/80">
              {dateFormatted ? `${dateFormatted} • ` : ''}नई दिल्ली समयानुसार
            </p>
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
        {/* Tithi & Vaar */}
        <div className="rounded-lg bg-slate-900/60 p-2.5 border border-slate-800">
          <span className="block text-[11px] text-slate-400 flex items-center gap-1">
            <Sun className="h-3 w-3 text-amber-400" /> वार व तिथि
          </span>
          <span className="mt-1 block font-semibold text-slate-100 truncate">
            {panchang ? `${panchang.vaar.name}, ${panchang.tithi.name}` : 'उदयातिथि...'}
          </span>
          <span className="text-[10px] text-amber-400/90 truncate block">
            {panchang ? `${panchang.tithi.paksha} पक्ष` : 'शुक्ल/कृष्ण'}
          </span>
        </div>

        {/* Nakshatra */}
        <div className="rounded-lg bg-slate-900/60 p-2.5 border border-slate-800">
          <span className="block text-[11px] text-slate-400 flex items-center gap-1">
            <Moon className="h-3 w-3 text-purple-400" /> आज का नक्षत्र
          </span>
          <span className="mt-1 block font-semibold text-slate-100 truncate">
            {panchang ? panchang.nakshatra.name : 'नक्षत्र गणना...'}
          </span>
          <span className="text-[10px] text-purple-300/80 truncate block">
            {panchang?.nakshatra.percentage ? `भोग: ${panchang.nakshatra.percentage}%` : 'भोग काल'}
          </span>
        </div>

        {/* Yoga & Karana */}
        <div className="rounded-lg bg-slate-900/60 p-2.5 border border-slate-800">
          <span className="block text-[11px] text-slate-400 flex items-center gap-1">
            <Compass className="h-3 w-3 text-cyan-400" /> योग व करण
          </span>
          <span className="mt-1 block font-semibold text-slate-100 truncate">
            {panchang ? panchang.yoga.name : 'दैनिक योग...'}
          </span>
          <span className="text-[10px] text-cyan-300/80 truncate block">
            {panchang ? `करण: ${panchang.karana.name}` : 'करण काल'}
          </span>
        </div>

        {/* Sunrise & Sunset */}
        <div className="rounded-lg bg-slate-900/60 p-2.5 border border-slate-800">
          <span className="block text-[11px] text-slate-400 flex items-center gap-1">
            <Sunrise className="h-3 w-3 text-amber-300" /> सूर्योदय / सूर्यास्त
          </span>
          <span className="mt-1 block font-semibold text-slate-100 truncate">
            {panchang?.dailyTiming?.sunrise ? `${panchang.dailyTiming.sunrise}` : '06:45 AM'}
          </span>
          <span className="text-[10px] text-slate-400 truncate block">
            अस्त: {panchang?.dailyTiming?.sunset ? `${panchang.dailyTiming.sunset}` : '05:35 PM'}
          </span>
        </div>
      </div>
    </div>
  );
}
