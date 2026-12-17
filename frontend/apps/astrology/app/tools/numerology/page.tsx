'use client';

// Astrology NASA — Numerology tool

import { useState } from 'react';
import ToolShell from '@/components/ToolShell';
import { calcNumerology } from '@/lib/tools';
import type { NumerologyResult } from '@/lib/types';

export default function NumerologyToolPage() {
  const [year, setYear] = useState(1990);
  const [month, setMonth] = useState(1);
  const [day, setDay] = useState(1);
  const [name, setName] = useState('');
  const [result, setResult] = useState<NumerologyResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const inputCls =
    'w-full rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-2 text-sm text-slate-100 outline-none focus:border-amber-500';

  const run = async () => {
    setLoading(true);
    setError('');
    const res = await calcNumerology({ year, month, day, name });
    setLoading(false);
    if (res.success && res.data) setResult(res.data);
    else setError(res.error?.message || 'गणना विफल रही।');
  };

  return (
    <ToolShell title="अंक ज्योतिष" subtitle="मूलांक, भाग्यांक और चाल्डियन नामांक।">
      <div className="mb-6 grid grid-cols-2 gap-3 rounded-xl border border-slate-800 bg-slate-900/40 p-5 md:grid-cols-5">
        <label className="block">
          <span className="mb-1 block text-xs text-slate-400">दिन</span>
          <input aria-label="दिन" type="number" min={1} max={31} className={inputCls} value={day} onChange={(e) => setDay(Number(e.target.value))} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-slate-400">माह</span>
          <input aria-label="माह" type="number" min={1} max={12} className={inputCls} value={month} onChange={(e) => setMonth(Number(e.target.value))} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-slate-400">वर्ष</span>
          <input aria-label="वर्ष" type="number" className={inputCls} value={year} onChange={(e) => setYear(Number(e.target.value))} />
        </label>
        <label className="col-span-2 block">
          <span className="mb-1 block text-xs text-slate-400">नाम (वैकल्पिक, अंग्रेज़ी में)</span>
          <input aria-label="नाम (वैकल्पिक, अंग्रेज़ी में)" className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ramesh" />
        </label>
      </div>

      <button
        type="button"
        onClick={run}
        disabled={loading}
        className="mb-6 w-full rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-accent-contrast hover:bg-amber-400 disabled:opacity-50"
      >
        {loading ? 'गणना हो रही है…' : 'गणना करें'}
      </button>
      {error && <p className="mb-6 text-sm text-red-400">{error}</p>}

      {result && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-amber-500/25 bg-slate-900/40 p-6 text-center">
            <p className="mb-1 text-xs uppercase tracking-wide text-slate-400">मूलांक</p>
            <p className="text-4xl font-bold text-amber-400">{result.radicalNumber}</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-6 text-center">
            <p className="mb-1 text-xs uppercase tracking-wide text-slate-400">भाग्यांक</p>
            <p className="text-4xl font-bold text-white">{result.destinyNumber}</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-6 text-center">
            <p className="mb-1 text-xs uppercase tracking-wide text-slate-400">नामांक</p>
            <p className="text-4xl font-bold text-white">{result.nameNumber ?? '—'}</p>
          </div>
        </div>
      )}
    </ToolShell>
  );
}