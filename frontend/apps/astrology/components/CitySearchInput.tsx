'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Frontend — Indian & World Cities Autocomplete
 * Rule 06 / Rule 12 compliant: Sub-250 lines.
 */

import { useState } from 'react';
import { MapPin } from 'lucide-react';
import { POPULAR_CITIES, type CityLocation } from '@/lib/cities';

export type { CityLocation };
export { POPULAR_CITIES };

export interface CitySearchInputProps {
  onSelect: (city: CityLocation) => void;
  selectedCityName?: string;
}

export default function CitySearchInput({ onSelect, selectedCityName }: CitySearchInputProps) {
  const [query, setQuery] = useState(selectedCityName || '');
  const [isOpen, setIsOpen] = useState(false);

  const filtered = POPULAR_CITIES.filter(
    (c) =>
      c.name.toLowerCase().includes(query.toLowerCase()) ||
      c.nameHindi.includes(query)
  );

  return (
    <div className="relative w-full">
      <label className="relative block">
        <MapPin className="absolute left-2.5 top-2.5 h-4 w-4 text-amber-400" />
        <input
          type="text"
          aria-label="नगर खोजें"
          placeholder="नगर खोजें (उदा. उज्जैन, भोपाल, दिल्ली, ब्यावरा)..."
          value={query}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          className="w-full rounded-lg border border-slate-700 bg-slate-900/80 py-2 pl-9 pr-3 text-xs text-slate-100 placeholder-slate-500 outline-none focus:border-amber-500"
        />
      </label>

      {isOpen && (
        <div className="absolute z-50 mt-1 max-h-48 w-full overflow-y-auto rounded-lg border border-slate-700 bg-slate-900/95 p-1 shadow-2xl backdrop-blur">
          {filtered.length > 0 ? (
            filtered.map((c) => (
              <button
                key={c.name}
                type="button"
                onClick={() => {
                  setQuery(`${c.nameHindi} (${c.name})`);
                  setIsOpen(false);
                  onSelect(c);
                }}
                className="flex w-full items-center justify-between rounded px-2.5 py-1.5 text-left text-xs text-slate-300 transition hover:bg-amber-500/15 hover:text-amber-300"
              >
                <span>{c.nameHindi} <span className="text-[10px] text-slate-500 font-mono">({c.name})</span></span>
                <span className="text-[10px] text-slate-400 font-mono">
                  {c.lat.toFixed(2)}°, {c.lon.toFixed(2)}°
                </span>
              </button>
            ))
          ) : (
            <div className="px-3 py-2 text-center text-xs text-slate-500">
              नगर नहीं मिला — कृपया नीचे अक्षांश/देशांतर सीधे दर्ज करें।
            </div>
          )}
        </div>
      )}
    </div>
  );
}

