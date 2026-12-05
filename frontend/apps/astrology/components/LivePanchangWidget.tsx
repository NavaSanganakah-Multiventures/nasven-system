/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Server-rendered daily Panchang & Muhurta widget for the homepage.
 * Data arrives as props from the server so crawlers and no-JS users see it.
 */

import Link from 'next/link';
import { ArrowRight, CalendarDays, Compass, Moon, Sunrise, Sun } from 'lucide-react';
import type { PanchangResult } from '@/lib/types';
import type { AdvancedMuhurtaData } from '@/lib/server-daily';
import { formatIstTime } from '@/lib/panchang-seo';

function range(start?: string, end?: string): string {
  if (!start || !end) return '—';
  return `${formatIstTime(start)} – ${formatIstTime(end)}`;
}

export default function LivePanchangWidget({
  panchang,
  muhurat,
  dateLabel,
}: {
  panchang: PanchangResult | null;
  muhurat: AdvancedMuhurtaData | null;
  dateLabel: string;
}) {
  const rahu = muhurat?.timings?.rahuKaal;
  const abhijit = muhurat?.timings?.abhijitMuhurta;
  const brahma = muhurat?.timings?.brahmaMuhurta;

  return (
    <div className="card-vedic border-accent/30 p-4 text-left sm:p-5">
      <div className="flex flex-col justify-between gap-3 border-b border-line pb-3 sm:flex-row sm:items-center">
        <div className="flex items-center gap-2">
          <CalendarDays className="h-5 w-5 text-accent" aria-hidden="true" />
          <div>
            <h3 className="flex items-center gap-2 text-sm font-bold text-foreground">
              आज का दैनिक पंचांग व शुभ काल
            </h3>
            <p className="text-[11px] text-accent">
              {dateLabel ? `${dateLabel} • ` : ''}नई दिल्ली समयानुसार
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/tools/panchang"
            className="flex items-center gap-1 rounded-lg border border-accent/30 bg-accent/10 px-3 py-1 text-xs text-accent transition hover:bg-accent/20"
          >
            विस्तृत पंचांग <ArrowRight className="h-3 w-3" aria-hidden="true" />
          </Link>
          <Link
            href="/tools/choghadiya"
            className="flex items-center gap-1 rounded-lg bg-accent px-3 py-1 text-xs font-semibold text-accent-contrast transition hover:bg-accent-strong"
          >
            चौघड़िया <ArrowRight className="h-3 w-3" aria-hidden="true" />
          </Link>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-4 sm:gap-3">
        <div className="rounded-lg border border-line bg-surface-2 p-2.5">
          <span className="flex items-center gap-1 text-[11px] text-muted">
            <Sun className="h-3 w-3 text-accent" aria-hidden="true" /> वार व तिथि
          </span>
          <span className="mt-1 block truncate font-semibold text-foreground">
            {panchang ? `${panchang.vaar.name}, ${panchang.tithi.name}` : 'उपलब्ध नहीं'}
          </span>
          <span className="block truncate text-[10px] text-accent">
            {panchang ? panchang.tithi.paksha : '—'}
          </span>
        </div>

        <div className="rounded-lg border border-line bg-surface-2 p-2.5">
          <span className="flex items-center gap-1 text-[11px] text-muted">
            <Moon className="h-3 w-3 text-accent" aria-hidden="true" /> आज का नक्षत्र
          </span>
          <span className="mt-1 block truncate font-semibold text-foreground">
            {panchang ? panchang.nakshatra.name : 'उपलब्ध नहीं'}
          </span>
          <span className="block truncate text-[10px] text-muted">
            {panchang?.nakshatra.percentage ? `भोग: ${panchang.nakshatra.percentage}` : '—'}
          </span>
        </div>

        <div className="rounded-lg border border-line bg-surface-2 p-2.5">
          <span className="flex items-center gap-1 text-[11px] text-muted">
            <Compass className="h-3 w-3 text-accent" aria-hidden="true" /> योग व करण
          </span>
          <span className="mt-1 block truncate font-semibold text-foreground">
            {panchang ? panchang.yoga.name : 'उपलब्ध नहीं'}
          </span>
          <span className="block truncate text-[10px] text-muted">
            {panchang ? `करण: ${panchang.karana.name}` : '—'}
          </span>
        </div>

        <div className="rounded-lg border border-line bg-surface-2 p-2.5">
          <span className="flex items-center gap-1 text-[11px] text-muted">
            <Sunrise className="h-3 w-3 text-accent" aria-hidden="true" /> सूर्योदय / सूर्यास्त
          </span>
          <span className="mt-1 block truncate font-semibold text-foreground">
            {panchang ? formatIstTime(panchang.dailyTiming.sunrise) : '—'}
          </span>
          <span className="block truncate text-[10px] text-muted">
            अस्त: {panchang ? formatIstTime(panchang.dailyTiming.sunset) : '—'}
          </span>
        </div>

        <div className="rounded-lg border border-red-500/25 bg-red-500/5 p-2.5">
          <span className="block text-[11px] text-muted">राहुकाल</span>
          <span className="mt-1 block font-semibold text-red-500">
            {rahu ? range(rahu.start, rahu.end) : '—'}
          </span>
        </div>

        <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/5 p-2.5">
          <span className="block text-[11px] text-muted">अभिजीत मुहूर्त</span>
          <span className="mt-1 block font-semibold text-emerald-500">
            {abhijit ? range(abhijit.start, abhijit.end) : '—'}
          </span>
        </div>

        <div className="rounded-lg border border-line bg-surface-2 p-2.5">
          <span className="block text-[11px] text-muted">ब्रह्म मुहूर्त</span>
          <span className="mt-1 block font-semibold text-foreground">
            {brahma ? range(brahma.start, brahma.end) : '—'}
          </span>
        </div>

        <div className="rounded-lg border border-line bg-surface-2 p-2.5">
          <span className="block text-[11px] text-muted">चंद्रोदय / चंद्रास्त</span>
          <span className="mt-1 block font-semibold text-foreground">
            {panchang ? formatIstTime(panchang.dailyTiming.moonrise) : '—'}
          </span>
          <span className="block text-[10px] text-muted">
            अस्त: {panchang ? formatIstTime(panchang.dailyTiming.moonset) : '—'}
          </span>
        </div>
      </div>
    </div>
  );
}
