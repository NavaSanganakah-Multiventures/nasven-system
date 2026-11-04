'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Frontend — Indian & World Cities Autocomplete
 * Rule 06 / Rule 12 compliant: Sub-250 lines.
 */

import { useState } from 'react';
import { MapPin } from 'lucide-react';

export interface CityLocation {
  name: string;
  nameHindi: string;
  lat: number;
  lon: number;
  tz: number;
}

export const POPULAR_CITIES: CityLocation[] = [
  { name: 'New Delhi', nameHindi: 'नई दिल्ली', lat: 28.6139, lon: 77.209, tz: 5.5 },
  { name: 'Varanasi (Kashi)', nameHindi: 'वाराणसी (काशी)', lat: 25.3176, lon: 82.9739, tz: 5.5 },
  { name: 'Ujjain (Mahakal)', nameHindi: 'उज्जैन (महाकाल)', lat: 23.1765, lon: 75.7885, tz: 5.5 },
  { name: 'Ayodhya', nameHindi: 'अयोध्या धाम', lat: 26.7922, lon: 82.1998, tz: 5.5 },
  { name: 'Haridwar', nameHindi: 'हरिद्वार', lat: 29.9457, lon: 78.1642, tz: 5.5 },
  { name: 'Prayagraj (Triveni)', nameHindi: 'प्रयागराज (संगम)', lat: 25.4358, lon: 81.8463, tz: 5.5 },
  { name: 'Mathura', nameHindi: 'मथुरा (श्रीकृष्ण जन्मभूमि)', lat: 27.4924, lon: 77.6737, tz: 5.5 },
  { name: 'Bhopal', nameHindi: 'भोपाल', lat: 23.2599, lon: 77.4126, tz: 5.5 },
  { name: 'Indore', nameHindi: 'इंदौर', lat: 22.7196, lon: 75.8577, tz: 5.5 },
  { name: 'Biaora (Rajgarh)', nameHindi: 'ब्यावरा (राजगढ़)', lat: 23.9167, lon: 76.9167, tz: 5.5 },
  { name: 'Suthaliya (Rajgarh)', nameHindi: 'सुठालिया (राजगढ़)', lat: 23.9833, lon: 77.0167, tz: 5.5 },
  { name: 'Mumbai', nameHindi: 'मुंबई', lat: 19.076, lon: 72.8777, tz: 5.5 },
  { name: 'Kolkata', nameHindi: 'कोलकाता', lat: 22.5726, lon: 88.3639, tz: 5.5 },
  { name: 'Chennai', nameHindi: 'चेन्नई', lat: 13.0827, lon: 80.2707, tz: 5.5 },
  { name: 'Bengaluru', nameHindi: 'बेंगलुरु', lat: 12.9716, lon: 77.5946, tz: 5.5 },
  { name: 'Hyderabad', nameHindi: 'हैदराबाद', lat: 17.385, lon: 78.4867, tz: 5.5 },
  { name: 'Jaipur', nameHindi: 'जयपुर', lat: 26.9124, lon: 75.7873, tz: 5.5 },
  { name: 'Lucknow', nameHindi: 'लखनऊ', lat: 26.8467, lon: 80.9462, tz: 5.5 },
  { name: 'Patna', nameHindi: 'पटना', lat: 25.5941, lon: 85.1376, tz: 5.5 },
  { name: 'Ahmedabad', nameHindi: 'अहमदाबाद', lat: 23.0225, lon: 72.5714, tz: 5.5 },
  { name: 'Pune', nameHindi: 'पुणे', lat: 18.5204, lon: 73.8567, tz: 5.5 },
  { name: 'Nagpur', nameHindi: 'नागपुर', lat: 21.1458, lon: 79.0882, tz: 5.5 },
  { name: 'London (UK)', nameHindi: 'लंदन (UK)', lat: 51.5074, lon: -0.1278, tz: 0 },
  { name: 'New York (USA)', nameHindi: 'न्यूयॉर्क (USA)', lat: 40.7128, lon: -74.006, tz: -5 },
];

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
      <div className="relative">
        <MapPin className="absolute left-2.5 top-2.5 h-4 w-4 text-amber-400" />
        <input
          type="text"
          placeholder="नगर खोजें (उदा. उज्जैन, भोपाल, दिल्ली, ब्यावरा)..."
          value={query}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          className="w-full rounded-lg border border-slate-700 bg-slate-900/80 py-2 pl-9 pr-3 text-xs text-slate-100 placeholder-slate-500 outline-none focus:border-amber-500"
        />
      </div>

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

