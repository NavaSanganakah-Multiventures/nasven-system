'use client';

// Astrology NASA — Vivah Muhurat tool

import { useState } from 'react';
import ToolShell from '@/components/ToolShell';
import { calcVivahMuhurat } from '@/lib/tools';
import type { MuhuratDay } from '@/lib/types';

export default function MuhuratToolPage() {
  const [boyRashi, setBoyRashi] = useState(2);
  const [girlRashi, setGirlRashi] = useState(7);
  const [startDate, setStartDate] = useState('2026-11-15');
  const [endDate, setEndDate] = useState('2026-11-30');
  const [latitude, setLatitude] = useState(28.6139);
  const [longitude, setLongitude] = useState(77.209);
  const [days, setDays] = useState<MuhuratDay[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const inputCls =
    'w-full rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-2 text-sm text-slate-100 outline-none focus:border-amber-500';

  const run = async () => {
    setLoading(true);
    setError('');
    const res = await calcVivahMuhurat({
      boyDetails: { rashiNum: boyRashi },
      girlDetails: { rashiNum: girlRashi },
      startDate: `${startDate}T00:00:00Z`,
      endDate: `${endDate}T00:00:00Z`,
      latitude,
      longitude,
    });
    setLoading(false);
    if (res.success && res.data) setDays(res.data);
    else setError(res.error?.message || 'मुहूर्त गणना विफल रही।');
  };

  const colorCls: Record<MuhuratDay['color'], string> = {
    Green: 'border-emerald-500/50 bg-emerald-500/10',
    Yellow: 'border-yellow-500/40 bg-yellow-500/10',
    Red: 'border-red-500/40 bg-red-500/10',
  };

  return (
    <ToolShell
      title="विवाह मुहूर्त"
      subtitle="वर-वधु की राशि और दिनांक सीमा — खरमास, भद्रा, अस्त, तिथि/नक्षत्र शुद्धि और शुभ लग्न के साथ।"
    >
      <div className="mb-6 grid grid-cols-2 gap-3 rounded-xl border border-slate-800 bg-slate-900/40 p-5 md:grid-cols-6">
        <label className="block">
          <span className="mb-1 block text-xs text-slate-400">वर राशि (1-12)</span>
          <input aria-label="वर राशि (1-12)" type="number" min={1} max={12} className={inputCls} value={boyRashi} onChange={(e) => setBoyRashi(Number(e.target.value))} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-slate-400">वधु राशि (1-12)</span>
          <input aria-label="वधु राशि (1-12)" type="number" min={1} max={12} className={inputCls} value={girlRashi} onChange={(e) => setGirlRashi(Number(e.target.value))} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-slate-400">प्रारंभ</span>
          <input aria-label="प्रारंभ" type="date" className={inputCls} value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-slate-400">समाप्ति</span>
          <input aria-label="समाप्ति" type="date" className={inputCls} value={endDate} onChange={(e) => setEndDate(e.target.value)} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-slate-400">अक्षांश</span>
          <input aria-label="अक्षांश" type="number" step="any" className={inputCls} value={latitude} onChange={(e) => setLatitude(Number(e.target.value))} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-slate-400">देशांतर</span>
          <input aria-label="देशांतर" type="number" step="any" className={inputCls} value={longitude} onChange={(e) => setLongitude(Number(e.target.value))} />
        </label>
      </div>

      <button
        type="button"
        onClick={run}
        disabled={loading}
        className="mb-6 w-full rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-accent-contrast hover:bg-amber-400 disabled:opacity-50"
      >
        {loading ? 'मुहूर्त खोजा जा रहा है…' : 'मुहूर्त खोजें'}
      </button>
      {error && <p className="mb-6 text-sm text-red-400">{error}</p>}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {days.map((d) => (
          <div key={d.date} className={`rounded-xl border p-4 ${colorCls[d.color]}`}>
            <div className="mb-1 flex items-center justify-between">
              <p className="font-semibold text-white">
                {new Date(d.date).toLocaleDateString('hi-IN', { timeZone: 'Asia/Kolkata', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
              </p>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  d.color === 'Green' ? 'bg-emerald-500 text-accent-contrast' : d.color === 'Yellow' ? 'bg-yellow-500 text-accent-contrast' : 'bg-red-500 text-white'
                }`}
              >
                {d.color === 'Green' ? 'शुभ' : d.color === 'Yellow' ? 'मध्यम' : 'वर्जित'}
              </span>
            </div>
            <p className="text-xs text-slate-300">
              {d.tithi} • {d.nakshatra} • अंक {d.score}/100
            </p>
            {d.reasons?.length > 0 && (
              <p className="mt-2 text-[11px] leading-relaxed text-slate-400">{d.reasons.slice(0, 3).join(' • ')}</p>
            )}
            {d.shubhLagnas?.length > 0 && (
              <p className="mt-2 text-[11px] text-emerald-300">
                शुभ लग्न: {d.shubhLagnas.map((l) => `${l.startTime}–${l.endTime}`).join(', ')}
              </p>
            )}
          </div>
        ))}
      </div>
    </ToolShell>
  );
}