'use client';

// Astrology NASA — Vedic weather tool (rain + sapt nadi)

import { useState } from 'react';
import ToolShell from '@/components/ToolShell';
import { calcRain, calcSaptNadi } from '@/lib/tools';
import type { RainPrediction } from '@/lib/types';

interface SaptNadiRow {
  planet: string;
  nakshatra: string;
  nadi: string;
  isLordInOwnNadi: boolean;
  effect: string;
}

export default function WeatherToolPage() {
  const [dateIST, setDateIST] = useState('25/06/2026, 12:00:00 PM');
  const [lat, setLat] = useState(28.6139);
  const [lon, setLon] = useState(77.209);
  const [rain, setRain] = useState<RainPrediction | null>(null);
  const [nadi, setNadi] = useState<SaptNadiRow[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const inputCls =
    'w-full rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-2 text-sm text-slate-100 outline-none focus:border-amber-500';

  const run = async () => {
    setLoading(true);
    setError('');
    const [rainRes, nadiRes] = await Promise.all([
      calcRain({ dateIST, lat, lon }),
      calcSaptNadi({ dateIST }),
    ]);
    setLoading(false);
    if (rainRes.success && rainRes.data) setRain(rainRes.data);
    else setError(rainRes.error?.message || 'गणना विफल रही।');
    if (nadiRes.success && nadiRes.data) setNadi(nadiRes.data.planets);
  };

  return (
    <ToolShell title="वैदिक मौसम" subtitle="मेघ गर्भ (195 दिन) नियम से वर्षा संभावना + सप्त नाड़ी चक्र।">
      <div className="mb-6 grid grid-cols-1 gap-3 rounded-xl border border-slate-800 bg-slate-900/40 p-5 md:grid-cols-3">
        <label className="block">
          <span className="mb-1 block text-xs text-slate-400">तिथि (IST)</span>
          <input className={inputCls} value={dateIST} onChange={(e) => setDateIST(e.target.value)} placeholder="DD/MM/YYYY, HH:MM:SS AM/PM" />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-slate-400">अक्षांश</span>
          <input type="number" step="any" className={inputCls} value={lat} onChange={(e) => setLat(Number(e.target.value))} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-slate-400">देशांतर</span>
          <input type="number" step="any" className={inputCls} value={lon} onChange={(e) => setLon(Number(e.target.value))} />
        </label>
      </div>

      <button
        onClick={run}
        disabled={loading}
        className="mb-6 w-full rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-black hover:bg-amber-400 disabled:opacity-50"
      >
        {loading ? 'गणना हो रही है…' : 'वर्षा संभावना देखें'}
      </button>
      {error && <p className="mb-6 text-sm text-red-400">{error}</p>}

      {rain && (
        <div className="mb-6 rounded-xl border border-sky-500/30 bg-slate-900/40 p-5">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-lg font-bold text-white">वर्षा संभावना</h3>
            <p className="text-3xl font-bold text-sky-400">{rain.rainProbabilityPercentage}%</p>
          </div>
          <div className="mb-4 h-3 overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-500 to-blue-400"
              style={{ width: `${Math.min(100, rain.rainProbabilityPercentage)}%` }}
            />
          </div>
          {rain.contributingFactors.length > 0 && (
            <ul className="space-y-1">
              {rain.contributingFactors.map((f, i) => (
                <li key={i} className="text-sm text-slate-300">☂ {f}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {nadi && (
        <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/40">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-xs uppercase text-slate-400">
                <th className="px-4 py-3">ग्रह</th>
                <th className="px-4 py-3">नक्षत्र</th>
                <th className="px-4 py-3">नाड़ी</th>
                <th className="px-4 py-3">प्रभाव</th>
              </tr>
            </thead>
            <tbody>
              {nadi.map((row, i) => (
                <tr key={i} className="border-b border-slate-800/60">
                  <td className="px-4 py-2.5 font-medium text-white">{row.planet}</td>
                  <td className="px-4 py-2.5 text-slate-300">{row.nakshatra}</td>
                  <td className={`px-4 py-2.5 ${row.isLordInOwnNadi ? 'font-semibold text-amber-300' : 'text-slate-300'}`}>
                    {row.nadi} {row.isLordInOwnNadi && '• स्वग्रही'}
                  </td>
                  <td className="px-4 py-2.5 text-xs leading-relaxed text-slate-400">{row.effect}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </ToolShell>
  );
}