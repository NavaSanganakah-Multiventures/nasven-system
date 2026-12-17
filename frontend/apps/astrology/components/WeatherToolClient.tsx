'use client';

import { useState, useEffect, useRef } from 'react';
import ToolShell from '@/components/ToolShell';
import { calcRain, calcSaptNadi } from '@/lib/tools';
import { DEFAULT_DELHI_COORDS } from '@/lib/seo';
import type { SaptNadiRow } from '@/lib/server-daily';
import type { RainPrediction } from '@/lib/types';

export default function WeatherToolClient({
  initialRain,
  initialNadi,
  defaultDateIST,
  istDateLabel,
}: {
  initialRain: RainPrediction | null;
  initialNadi: SaptNadiRow[] | null;
  defaultDateIST: string;
  istDateLabel: string;
}) {
  const [dateIST, setDateIST] = useState(defaultDateIST);
  const [lat, setLat] = useState<number>(DEFAULT_DELHI_COORDS.latitude);
  const [lon, setLon] = useState<number>(DEFAULT_DELHI_COORDS.longitude);
  const [rain, setRain] = useState<RainPrediction | null>(initialRain);
  const [nadi, setNadi] = useState<SaptNadiRow[] | null>(initialNadi);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const reqIdRef = useRef(0);

  useEffect(() => {
    if (initialRain) return;
    let cancelled = false;
    Promise.all([
      calcRain({
        dateIST: defaultDateIST,
        lat: DEFAULT_DELHI_COORDS.latitude,
        lon: DEFAULT_DELHI_COORDS.longitude,
      }),
      calcSaptNadi({ dateIST: defaultDateIST }),
    ])
      .then(([rainRes, nadiRes]) => {
        if (cancelled) return;
        if (rainRes.success && rainRes.data) setRain(rainRes.data);
        else setError(rainRes.error?.message || 'वैदिक मौसम डेटा लोड नहीं हो सका।');
        if (nadiRes.success && nadiRes.data) setNadi(nadiRes.data.planets);
      })
      .catch(() => {
        if (!cancelled) setError('वैदिक मौसम डेटा लोड नहीं हो सका।');
      });
    return () => {
      cancelled = true;
    };
  }, [initialRain, defaultDateIST]);

  const inputCls =
    'w-full rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-2 text-sm text-slate-100 outline-none focus:border-amber-500';

  const run = async () => {
    const reqId = ++reqIdRef.current;
    setLoading(true);
    setError('');
    try {
      const [rainRes, nadiRes] = await Promise.all([
        calcRain({ dateIST, lat, lon }),
        calcSaptNadi({ dateIST }),
      ]);
      if (reqId !== reqIdRef.current) return;
      if (rainRes.success && rainRes.data) setRain(rainRes.data);
      else setError(rainRes.error?.message || 'गणना विफल रही।');
      if (nadiRes.success && nadiRes.data) setNadi(nadiRes.data.planets);
    } catch {
      if (reqId === reqIdRef.current) setError('सर्वर से संपर्क नहीं हो सका।');
    } finally {
      if (reqId === reqIdRef.current) setLoading(false);
    }
  };

  return (
    <ToolShell
      title={`वैदिक मौसम एवं सप्त नाड़ी चक्र — ${istDateLabel}`}
      subtitle="मेघ गर्भ (195 दिन) नियम से वर्षा संभावना + सप्त नाड़ी चक्र (नई दिल्ली IST दैनिक अद्यतन)।"
    >
      <div className="mb-6 grid grid-cols-1 gap-3 rounded-xl border border-slate-800 bg-slate-900/40 p-5 md:grid-cols-3">
        <label className="block">
          <span className="mb-1 block text-xs text-slate-400">तिथि (IST)</span>
          <input aria-label="तिथि (IST)"
            className={inputCls}
            value={dateIST}
            onChange={(e) => setDateIST(e.target.value)}
            placeholder="DD/MM/YYYY, HH:MM:SS AM/PM"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-slate-400">अक्षांश</span>
          <input aria-label="अक्षांश" type="number" step="any" className={inputCls} value={lat} onChange={(e) => setLat(Number(e.target.value))} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-slate-400">देशांतर</span>
          <input aria-label="देशांतर" type="number" step="any" className={inputCls} value={lon} onChange={(e) => setLon(Number(e.target.value))} />
        </label>
      </div>

      <button
        type="button"
        onClick={run}
        disabled={loading}
        className="mb-6 w-full rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-accent-contrast hover:bg-amber-400 disabled:opacity-50"
      >
        {loading ? 'गणना हो रही है…' : 'वर्षा संभावना देखें'}
      </button>
      {error && <p className="mb-6 text-sm text-red-400">{error}</p>}

      {rain && (
        <div className="mb-6 rounded-xl border border-sky-500/30 bg-slate-900/40 p-5">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-lg font-bold text-white">वर्षा संभावना</h2>
            <p className="text-3xl font-bold text-sky-400">{rain.rainProbabilityPercentage}%</p>
          </div>
          <div className="mb-4 h-3 overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-500 to-blue-400"
              style={{ width: `${Math.min(100, rain.rainProbabilityPercentage)}%` }}
            />
          </div>
          {rain.contributingFactors?.length > 0 && (
            <ul className="space-y-1">
              {rain.contributingFactors.map((f) => (
                <li key={f} className="text-sm text-slate-300">☂ {f}</li>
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
              {nadi.map((row) => (
                <tr key={row.planet} className="border-b border-slate-800/60">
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
