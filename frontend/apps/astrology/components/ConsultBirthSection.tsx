'use client';

import CitySearchInput from '@/components/CitySearchInput';
import type { SavedKundli } from '@/lib/types';

export default function ConsultBirthSection({
  savedKundlis,
  birthDate,
  setBirthDate,
  birthTime,
  setBirthTime,
  birthPlace,
  onSelectCity,
  notes,
  setNotes,
  onPickSaved,
  inputCls,
}: {
  savedKundlis: SavedKundli[];
  birthDate: string;
  setBirthDate: (v: string) => void;
  birthTime: string;
  setBirthTime: (v: string) => void;
  birthPlace: string;
  onSelectCity: (c: { name: string; lat: number; lon: number; tz: number }) => void;
  notes: string;
  setNotes: (v: string) => void;
  onPickSaved: (k: SavedKundli) => void;
  inputCls: string;
}) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold text-slate-300">3️⃣ जन्म विवरण (वैकल्पिक — कुंडली तैयारी हेतु)</p>
        {savedKundlis.length > 0 && (
          <select
            defaultValue=""
            onChange={(e) => {
              const picked = savedKundlis.find((k) => k.id === e.target.value);
              if (picked) onPickSaved(picked);
            }}
            className="rounded-lg border border-amber-500/30 bg-slate-900 px-2.5 py-1 text-[11px] text-amber-300 outline-none"
          >
            <option value="">सहेजी गई कुंडली चुनें…</option>
            {savedKundlis.map((k) => (
              <option key={k.id} value={k.id}>
                {k.name} ({k.date_of_birth})
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <label className="block">
          <span className="mb-1 block text-xs text-slate-400">जन्म तिथि</span>
          <input type="date" className={inputCls} value={birthDate} onChange={(e) => setBirthDate(e.target.value)} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-slate-400">जन्म समय</span>
          <input type="time" className={inputCls} value={birthTime} onChange={(e) => setBirthTime(e.target.value)} />
        </label>
        <div>
          <span className="mb-1 block text-xs text-slate-400">जन्म स्थान</span>
          <CitySearchInput key={birthPlace} selectedCityName={birthPlace} onSelect={onSelectCity} />
        </div>
      </div>

      <label className="block">
        <span className="mb-1 block text-xs text-slate-400">आपका प्रश्न या विशेष विवरण</span>
        <textarea
          rows={2}
          className={inputCls}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="अपनी प्रमुख जिज्ञासा संक्षेप में लिखें…"
        />
      </label>
    </div>
  );
}
