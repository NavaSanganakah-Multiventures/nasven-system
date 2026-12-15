'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Simplified panchang form: a date and a city. No birth time, no ayanamsa.
 */

import { useState } from 'react';
import { CalendarDays, Loader2, MapPin } from 'lucide-react';
import { POPULAR_CITIES, type CityLocation } from '@/lib/cities';

export interface PanchangQuery {
  isoDate: string;
  city: CityLocation;
}

export default function PanchangDateForm({
  onSubmit,
  loading = false,
  defaultIsoDate,
  defaultCityName = 'New Delhi',
}: {
  onSubmit: (query: PanchangQuery) => void;
  loading?: boolean;
  defaultIsoDate: string;
  defaultCityName?: string;
}) {
  const [isoDate, setIsoDate] = useState(defaultIsoDate);
  const [cityName, setCityName] = useState(defaultCityName);

  const city = POPULAR_CITIES.find((item) => item.name === cityName) ?? POPULAR_CITIES[0];

  const shiftDay = (days: number) => {
    const anchor = days === 0 || !isoDate ? defaultIsoDate : isoDate;
    const base = new Date(`${anchor}T12:00:00+05:30`);
    if (Number.isNaN(base.getTime())) {
      setIsoDate(defaultIsoDate);
      return;
    }
    base.setUTCDate(base.getUTCDate() + days);
    setIsoDate(
      new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(base)
    );
  };

  const inputCls =
    'w-full rounded-lg border border-line bg-surface-2 px-3 py-2 text-sm text-foreground outline-none transition focus:border-accent';

  return (
    <form
      action="#"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit({ isoDate, city });
      }}
      className="space-y-4"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <label className="block">
          <span className="mb-1 flex items-center gap-1 text-xs font-medium text-muted">
            <CalendarDays className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            पंचांग दिनांक
          </span>
          <input
            aria-label="पंचांग दिनांक"
            type="date"
            className={inputCls}
            value={isoDate}
            min="1900-01-01"
            max="2100-12-31"
            onChange={(event) => setIsoDate(event.target.value)}
            required
          />
        </label>

        <label className="block">
          <span className="mb-1 flex items-center gap-1 text-xs font-medium text-muted">
            <MapPin className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            स्थान (सूर्योदय/अस्त हेतु)
          </span>
          <select
            aria-label="स्थान (सूर्योदय/अस्त हेतु)"
            className={inputCls}
            value={city.name}
            onChange={(event) => setCityName(event.target.value)}
          >
            {POPULAR_CITIES.map((item) => (
              <option key={item.name} value={item.name}>
                {item.nameHindi} ({item.name})
              </option>
            ))}
          </select>
        </label>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-accent px-5 text-sm font-semibold text-accent-contrast transition hover:bg-accent-strong disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
          पंचांग देखें
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {[
          { label: 'आज', days: 0 },
          { label: 'कल', days: 1 },
          { label: 'परसों', days: 2 },
        ].map((quick) => (
          <button
            key={quick.label}
            type="button"
            onClick={() => shiftDay(quick.days)}
            className="rounded-full border border-line bg-surface px-3 py-1 text-xs font-medium text-muted transition hover:border-accent/40 hover:text-accent"
          >
            {quick.label}
          </button>
        ))}
        <span className="text-[11px] text-muted">
          बिना लॉगिन • बिना API Key • दिल्ली IST डिफ़ॉल्ट
        </span>
      </div>
    </form>
  );
}
