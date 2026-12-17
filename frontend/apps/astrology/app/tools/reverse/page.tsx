'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA — Reverse (Nashta Jataka / नष्ट जातक) Tool
 * Supports Nakshatra (+ Pada), Rashi, Exact Degree, and Namakshar Search.
 */

import { useState } from 'react';
import Link from 'next/link';
import ToolShell from '@/components/ToolShell';
import { calcReverse } from '@/lib/tools';

const RASHIS = ['मेष', 'वृषभ', 'मिथुन', 'कर्क', 'सिंह', 'कन्या', 'तुला', 'वृश्चिक', 'धनु', 'मकर', 'कुंभ', 'मीन'];
const NAKSHATRAS = [
  'अश्विनी', 'भरणी', 'कृत्तिका', 'रोहिणी', 'मृगशिरा', 'आर्द्रा', 'पुनर्वसु', 'पुष्य', 'आश्लेषा',
  'मघा', 'पूर्वा फाल्गुनी', 'उत्तरा फाल्गुनी', 'हस्त', 'चित्रा', 'स्वाति', 'विशाखा', 'अनुराधा', 'ज्येष्ठा',
  'मूल', 'पूर्वाषाढ़ा', 'उत्तराषाढ़ा', 'श्रवण', 'धनिष्ठा', 'शतभिषा', 'पूर्वा भाद्रपद', 'उत्तरा भाद्रपद', 'रेवती',
];
const BODIES = [
  { key: 'moon', name: 'चंद्र' }, { key: 'lagna', name: 'लग्न' },
  { key: 'sun', name: 'सूर्य' }, { key: 'jupiter', name: 'गुरु' },
  { key: 'saturn', name: 'शनि' }, { key: 'mars', name: 'मंगल' },
  { key: 'venus', name: 'शुक्र' }, { key: 'mercury', name: 'बुध' },
  { key: 'rahu', name: 'राहु' }, { key: 'ketu', name: 'केतु' },
];

export default function ReverseToolPage() {
  const [mode, setMode] = useState<'nakshatra' | 'rashi' | 'degree'>('nakshatra');
  const [nakTargets, setNakTargets] = useState<Record<string, number>>({ moon: 4 });
  const [padaTargets, setPadaTargets] = useState<Record<string, number>>({});
  const [rashiTargets, setRashiTargets] = useState<Record<string, number>>({ sun: 10 });
  const [degreeTargets, setDegreeTargets] = useState<Record<string, number>>({});
  const [startYear, setStartYear] = useState(1995);
  const [endYear, setEndYear] = useState(2005);
  const [lat, setLat] = useState(28.6139);
  const [lon, setLon] = useState(77.209);
  const [margin, setMargin] = useState(1.0);
  const [matches, setMatches] = useState<Array<{ matchedDate: string; accuracy: string }>>([]);
  const [searchCoords, setSearchCoords] = useState({ lat: 28.6139, lon: 77.209 });
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const inputCls = 'rounded-lg border border-slate-700 bg-slate-900/80 px-2 py-1.5 text-xs text-slate-100 outline-none focus:border-amber-500';

  const runSearch = async () => {
    setLoading(true);
    setError('');
    const payload: any = { startYear, endYear, latitude: lat, longitude: lon };
    if (mode === 'nakshatra') {
      payload.targetNakshatras = nakTargets;
      if (Object.keys(padaTargets).length > 0) payload.targetPadas = padaTargets;
    } else if (mode === 'rashi') {
      payload.targetRashis = rashiTargets;
    } else {
      payload.targetDegrees = degreeTargets;
      payload.margin = margin;
    }

    const res = await calcReverse(payload);
    setLoading(false);
    if (res.success && res.data) {
      setMatches(res.data.matches || []);
      setSearchCoords({ lat, lon });
      setTotal(res.data.totalFound || 0);
      if ((res.data.matches || []).length === 0) setError('इस अवधि में दिए गए ग्रह विन्यास का कोई मिलान नहीं मिला।');
    } else {
      setMatches([]);
      setTotal(0);
      setError(res.error?.message || 'विपरीत गणना विफल रही।');
    }
  };

  return (
    <ToolShell title="नष्ट जातक विपरीत गणना (Lost Birth-Chart Rectifier)" subtitle="नक्षत्र, चरण, राशि अथवा स्पष्ट अंशों से सटीक जन्म-काल खोजें।">
      <div className="mb-6 rounded-2xl border border-amber-500/30 bg-surface p-5 shadow-2xl">
        <div className="mb-5 flex flex-wrap gap-2 border-b border-slate-800 pb-3">
          {[
            { id: 'nakshatra', label: 'नक्षत्र व चरण आधारित' },
            { id: 'rashi', label: 'राशि आधारित' },
            { id: 'degree', label: 'स्पष्ट अंश (Degree)' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setMode(t.id as any)}
              className={`px-4 py-1.5 text-xs font-semibold rounded-lg transition ${
                mode === t.id ? 'bg-amber-500 text-accent-contrast font-bold shadow' : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {mode === 'nakshatra' && (
          <div className="mb-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
            {BODIES.map((b) => (
              <div key={b.key} className="rounded-xl border border-slate-800 bg-slate-950/60 p-2.5">
                <span className="block text-[11px] font-bold text-amber-400 mb-1">{b.name}</span>
                <div className="flex gap-1.5">
                  <select
                    aria-label={`${b.name} नक्षत्र`}
                    className={`w-full ${inputCls}`}
                    value={nakTargets[b.key] ?? ''}
                    onChange={(e) => {
                      const v = e.target.value === '' ? '' : Number(e.target.value);
                      const next = { ...nakTargets };
                      if (v === '') delete next[b.key]; else next[b.key] = v;
                      setNakTargets(next);
                    }}
                  >
                    <option value="">— नक्षत्र —</option>
                    {NAKSHATRAS.map((n, i) => (
                      <option key={i} value={i + 1}>{i + 1}. {n}</option>
                    ))}
                  </select>
                  <select
                    aria-label={`${b.name} चरण`}
                    className={`w-18 shrink-0 ${inputCls}`}
                    value={padaTargets[b.key] ?? ''}
                    onChange={(e) => {
                      const v = e.target.value === '' ? '' : Number(e.target.value);
                      const next = { ...padaTargets };
                      if (v === '') delete next[b.key]; else next[b.key] = v;
                      setPadaTargets(next);
                    }}
                  >
                    <option value="">चरण</option>
                    {[1, 2, 3, 4].map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>
              </div>
            ))}
          </div>
        )}

        {mode === 'rashi' && (
          <div className="mb-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
            {BODIES.map((b) => (
              <label key={b.key} className="block rounded-xl border border-slate-800 bg-slate-950/60 p-2.5">
                <span className="block text-[11px] font-bold text-amber-400 mb-1">{b.name}</span>
                <select
                  aria-label={`${b.name} राशि`}
                  className={`w-full ${inputCls}`}
                  value={rashiTargets[b.key] ?? ''}
                  onChange={(e) => {
                    const v = e.target.value === '' ? '' : Number(e.target.value);
                    const next = { ...rashiTargets };
                    if (v === '') delete next[b.key]; else next[b.key] = v;
                    setRashiTargets(next);
                  }}
                >
                  <option value="">— राशि —</option>
                  {RASHIS.map((r, i) => (
                    <option key={i} value={i + 1}>{i + 1}. {r}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        )}

        {mode === 'degree' && (
          <div className="mb-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
            {BODIES.map((b) => (
              <label key={b.key} className="block rounded-xl border border-slate-800 bg-slate-950/60 p-2.5">
                <span className="block text-[11px] font-bold text-amber-400 mb-1">{b.name} (0-360°)</span>
                <input
                  aria-label={`${b.name} (0-360°)`}
                  type="number"
                  step="0.01"
                  placeholder="अंश..."
                  className={`w-full ${inputCls}`}
                  value={degreeTargets[b.key] ?? ''}
                  onChange={(e) => {
                    const v = e.target.value === '' ? '' : Number(e.target.value);
                    const next = { ...degreeTargets };
                    if (v === '') delete next[b.key]; else next[b.key] = v;
                    setDegreeTargets(next);
                  }}
                />
              </label>
            ))}
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3 pt-3 border-t border-slate-800/80 items-end">
          <label className="block">
            <span className="block text-[10px] text-slate-400 mb-1">प्रारंभ वर्ष</span>
            <input aria-label="प्रारंभ वर्ष" type="number" className={`w-full ${inputCls}`} value={startYear} onChange={(e) => setStartYear(Number(e.target.value))} />
          </label>
          <label className="block">
            <span className="block text-[10px] text-slate-400 mb-1">समाप्ति वर्ष</span>
            <input aria-label="समाप्ति वर्ष" type="number" className={`w-full ${inputCls}`} value={endYear} onChange={(e) => setEndYear(Number(e.target.value))} />
          </label>
          <label className="block">
            <span className="block text-[10px] text-slate-400 mb-1">अक्षांश (Lat)</span>
            <input aria-label="अक्षांश (Lat)" type="number" step="0.0001" className={`w-full ${inputCls}`} value={lat} onChange={(e) => setLat(Number(e.target.value))} />
          </label>
          <label className="block">
            <span className="block text-[10px] text-slate-400 mb-1">देशांतर (Lon)</span>
            <input aria-label="देशांतर (Lon)" type="number" step="0.0001" className={`w-full ${inputCls}`} value={lon} onChange={(e) => setLon(Number(e.target.value))} />
          </label>
          <div className="col-span-2 flex items-end">
            <button
              type="button"
              onClick={runSearch}
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-accent-contrast font-bold text-xs uppercase tracking-wider transition cursor-pointer disabled:opacity-50"
            >
              {loading ? 'खोज जारी है…' : 'संभावित जन्म-काल खोजें'}
            </button>
          </div>
        </div>
      </div>

      {error && <div className="mb-6 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">{error}</div>}

      {matches.length > 0 && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-5 shadow-xl">
          <p className="mb-3 text-xs text-slate-400">
            कुल मिलान काल: <span className="font-bold text-amber-400">{total}</span> (प्रथम {matches.length} परिणाम)
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {matches.map((m, i) => {
              const dt = new Date(m.matchedDate);
              const istStr = dt.toLocaleString('hi-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'full', timeStyle: 'medium' });
              return (
                <div key={i} className="flex flex-col justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs">
                  <div>
                    <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">{m.accuracy}</span>
                    <p className="mt-2 font-bold text-slate-100">{istStr}</p>
                    <p className="text-[10px] font-mono text-slate-400">UTC: {m.matchedDate}</p>
                  </div>
                  <Link
                    href={(() => {
                      const istMs = dt.getTime() + 5.5 * 3600 * 1000;
                      const ist = new Date(istMs);
                      const dob = ist.toISOString().slice(0, 10);
                      const tob = ist.toISOString().slice(11, 16);
                      return `/tools/astro?dob=${encodeURIComponent(dob)}&tob=${encodeURIComponent(tob)}&lat=${searchCoords.lat}&lon=${searchCoords.lon}`;
                    })()}
                    className="self-end mt-2 px-3 py-1 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-300 text-[11px] font-semibold transition"
                  >
                    कुंडली देखें →
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </ToolShell>
  );
}
