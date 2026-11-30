'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Frontend — 1-Click Quick Kundli Creator on Landing Page
 * Rule 06 / Rule 12 compliant: Sub-250 lines.
 */

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Sparkles, Calendar, Clock, MapPin, ArrowRight } from 'lucide-react';
import { POPULAR_CITIES, type CityLocation } from './CitySearchInput';

export default function QuickKundliHero() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [dob, setDob] = useState('1995-01-01');
  const [tob, setTob] = useState('10:30');
  const [city, setCity] = useState<CityLocation>(POPULAR_CITIES[0]); // New Delhi

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const query = new URLSearchParams({
      name: name.trim() || 'जातक',
      dob,
      tob,
      lat: String(city.lat),
      lon: String(city.lon),
      tz: String(city.tz),
    });
    router.push(`/tools/astro?${query.toString()}`);
  };

  return (
    <div className="w-full max-w-xl mx-auto card-vedic p-5 sm:p-6 text-left shadow-2xl">
      <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/20 text-amber-400 font-bold text-sm">
            🕉️
          </span>
          <h2 className="text-sm sm:text-base font-bold text-white">
            निःशुल्क जन्मपत्रिका व कुण्डली निर्माण
          </h2>
        </div>
        <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-400">
          तत्काल फलित
        </span>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div>
          <label className="mb-1 block text-xs text-slate-300">जातक का नाम</label>
          <input
            type="text"
            placeholder="नाम दर्ज करें (वैकल्पिक)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-2 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:border-amber-500"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="mb-1 flex items-center gap-1.5 text-xs text-slate-300">
              <Calendar className="h-3.5 w-3.5 text-amber-400" />
              जन्म तिथि (DOB)
            </label>
            <input
              type="date"
              required
              value={dob}
              onChange={(e) => setDob(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-2 text-xs sm:text-sm text-slate-100 outline-none focus:border-amber-500"
            />
          </div>

          <div>
            <label className="mb-1 flex items-center gap-1.5 text-xs text-slate-300">
              <Clock className="h-3.5 w-3.5 text-amber-400" />
              जन्म समय (Time)
            </label>
            <input
              type="time"
              required
              value={tob}
              onChange={(e) => setTob(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-2 text-xs sm:text-sm text-slate-100 outline-none focus:border-amber-500"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 flex items-center gap-1.5 text-xs text-slate-300">
            <MapPin className="h-3.5 w-3.5 text-amber-400" />
            जन्म स्थान (City)
          </label>
          <select
            value={city.name}
            onChange={(e) => {
              const found = POPULAR_CITIES.find((c) => c.name === e.target.value);
              if (found) setCity(found);
            }}
            className="w-full rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-2 text-xs sm:text-sm text-slate-100 outline-none focus:border-amber-500"
          >
            {POPULAR_CITIES.map((c) => (
              <option key={c.name} value={c.name} className="bg-slate-900 text-slate-100">
                {c.nameHindi} ({c.name})
              </option>
            ))}
          </select>
        </div>

        <button
          type="submit"
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 py-3 text-xs sm:text-sm font-bold text-black shadow-lg hover:brightness-110 active:scale-[0.99] transition"
        >
          <Sparkles className="h-4 w-4" />
          सम्पूर्ण कुण्डली देखें (Free Kundli)
          <ArrowRight className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
