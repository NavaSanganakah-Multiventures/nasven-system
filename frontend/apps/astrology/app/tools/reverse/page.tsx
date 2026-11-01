'use client';

// Astrology NASA — Reverse (Nashta Jataka) tool

import { useState } from 'react';
import ToolShell from '@/components/ToolShell';
import { calcReverse } from '@/lib/tools';

const RASHI_NAMES = ['मेष', 'वृषभ', 'मिथुन', 'कर्क', 'सिंह', 'कन्या', 'तुला', 'वृश्चिक', 'धनु', 'मकर', 'कुंभ', 'मीन'];
const PLANET_KEYS = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn'];
const PLANET_NAMES: Record<string, string> = {
  sun: 'सूर्य', moon: 'चंद्र', mars: 'मंगल', mercury: 'बुध', jupiter: 'गुरु', venus: 'शुक्र', saturn: 'शनि',
};

export default function ReverseToolPage() {
  const [targets, setTargets] = useState<Record<string, number>>({ sun: 10 });
  const [startYear, setStartYear] = useState(2025);
  const [endYear, setEndYear] = useState(2026);
  const [matches, setMatches] = useState<Array<{ matchedDate: string; accuracy: string }>>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const inputCls =
    'rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-2 text-sm text-slate-100 outline-none focus:border-amber-500';

  const setTarget = (planet: string, rashi: number | '') => {
    const next = { ...targets };
    if (rashi === '') delete next[planet];
    else next[planet] = Number(rashi);
    setTargets(next);
  };

  const run = async () => {
    setLoading(true);
    setError('');
    const res = await calcReverse({ targetRashis: targets, startYear, endYear });
    setLoading(false);
    if (res.success && res.data) {
      setMatches(res.data.matches || []);
      setTotal(res.data.totalFound || 0);
    } else {
      setMatches([]);
      setTotal(0);
      setError(res.error?.message || 'विपरीत गणना विफल रही।');
    }
  };

  return (
    <ToolShell
      title="विपरीत गणना (नष्ट जातक)"
      subtitle="ग्रह राशियों से जन्म-काल खोजें — वर्ष सीमा रखें ताकि खोज तेज़ रहे।"
    >
      <div className="mb-6 rounded-xl border border-slate-800 bg-slate-900/40 p-5">
        <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {PLANET_KEYS.map((p) => (
            <label key={p} className="block">
              <span className="mb-1 block text-xs text-slate-400">{PLANET_NAMES[p]}</span>
              <select
                className="w-full rounded-lg border border-slate-700 bg-slate-900/60 px-2 py-2 text-sm text-slate-100"
                value={targets[p] ?? ''}
                onChange={(e) => setTarget(p, e.target.value === '' ? '' : Number(e.target.value))}
              >
                <option value="">—</option>
                {RASHI_NAMES.map((r, i) => (
                  <option key={i} value={i + 1}>{r}</option>
                ))}
              </select>
            </label>
          ))}
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <label className="block">
            <span className="mb-1 block text-xs text-slate-400">प्रारंभ वर्ष</span>
            <input type="number" className={inputCls} value={startYear} onChange={(e) => setStartYear(Number(e.target.value))} />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-slate-400">समाप्ति वर्ष</span>
            <input type="number" className={inputCls} value={endYear} onChange={(e) => setEndYear(Number(e.target.value))} />
          </label>
          <button
            onClick={run}
            disabled={loading || Object.keys(targets).length === 0}
            className="rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-black hover:bg-amber-400 disabled:opacity-50"
          >
            {loading ? 'खोज जारी है…' : 'जन्म-काल खोजें'}
          </button>
        </div>
      </div>
      {error && <p className="mb-6 text-sm text-red-400">{error}</p>}

      {matches.length > 0 && (
        <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-5">
          <p className="mb-3 text-sm text-slate-400">
            कुल मिलान काल: <span className="font-semibold text-white">{total}</span> (प्रथम 10 दिखाए गए)
          </p>
          <div className="space-y-2">
            {matches.map((m, i) => (
              <div key={i} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-black/30 px-4 py-2.5 text-sm">
                <span className="text-emerald-300">{new Date(m.matchedDate).toLocaleString('en-IN')}</span>
                <span className="text-xs text-slate-400">{m.accuracy}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </ToolShell>
  );
}