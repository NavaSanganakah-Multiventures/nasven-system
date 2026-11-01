'use client';

// Astrology NASA — Matchmaking tool (Ashtakoot + Synastry)

import { useState } from 'react';
import ToolShell from '@/components/ToolShell';
import { calcAshtakoot, calcSynastry, MatchProfileInput } from '@/lib/tools';
import type { AshtakootResult, SynastryResult } from '@/lib/types';

const KOOTA_LABELS: Record<string, string> = {
  varna: 'वर्ण',
  vashya: 'वश्य',
  tara: 'तारा',
  yoni: 'योनि',
  grahaMaitri: 'ग्रह मैत्री',
  gana: 'गण',
  bhakoot: 'भकूट',
  nadi: 'नाड़ी',
};

function profileInput(dateIST: string, lat: number, lon: number): MatchProfileInput {
  return { dateIST, lat, lon };
}

export default function MatchmakingToolPage() {
  const [boyDateIST, setBoyDateIST] = useState('01/01/1990, 10:30:00 AM');
  const [boyLat, setBoyLat] = useState(28.6139);
  const [boyLon, setBoyLon] = useState(77.209);
  const [girlDateIST, setGirlDateIST] = useState('15/03/1993, 02:15:00 PM');
  const [girlLat, setGirlLat] = useState(22.7196);
  const [girlLon, setGirlLon] = useState(75.8577);

  const [ashtakoot, setAshtakoot] = useState<AshtakootResult | null>(null);
  const [synastry, setSynastry] = useState<SynastryResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const inputCls =
    'w-full rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-2 text-sm text-slate-100 outline-none focus:border-amber-500';

  const run = async () => {
    setLoading(true);
    setError('');
    const boyProfile = profileInput(boyDateIST, boyLat, boyLon);
    const girlProfile = profileInput(girlDateIST, girlLat, girlLon);

    const [aRes, sRes] = await Promise.all([
      calcAshtakoot({ boyProfile, girlProfile }),
      calcSynastry({ boyProfile, girlProfile }),
    ]);
    setLoading(false);

    if (aRes.success && aRes.data) setAshtakoot(aRes.data);
    else setError(aRes.error?.message || 'मिलान गणना विफल रही।');
    if (sRes.success && sRes.data) setSynastry(sRes.data);
  };

  return (
    <ToolShell
      title="कुंडली मिलान"
      subtitle="वर-वधु की जन्म तिथियाँ (DD/MM/YYYY, HH:MM:SS AM/PM) — अष्टकूट 36 गुण + गहन सिनेस्ट्री।"
    >
      <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-5">
          <h3 className="mb-3 text-sm font-semibold text-amber-300">वर (लड़का)</h3>
          <label className="mb-2 block">
            <span className="mb-1 block text-xs text-slate-400">जन्म समय (IST)</span>
            <input className={inputCls} value={boyDateIST} onChange={(e) => setBoyDateIST(e.target.value)} placeholder="DD/MM/YYYY, HH:MM:SS AM/PM" />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="mb-1 block text-xs text-slate-400">अक्षांश</span>
              <input type="number" step="any" className={inputCls} value={boyLat} onChange={(e) => setBoyLat(Number(e.target.value))} />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs text-slate-400">देशांतर</span>
              <input type="number" step="any" className={inputCls} value={boyLon} onChange={(e) => setBoyLon(Number(e.target.value))} />
            </label>
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-5">
          <h3 className="mb-3 text-sm font-semibold text-amber-300">वधु (लड़की)</h3>
          <label className="mb-2 block">
            <span className="mb-1 block text-xs text-slate-400">जन्म समय (IST)</span>
            <input className={inputCls} value={girlDateIST} onChange={(e) => setGirlDateIST(e.target.value)} placeholder="DD/MM/YYYY, HH:MM:SS AM/PM" />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="mb-1 block text-xs text-slate-400">अक्षांश</span>
              <input type="number" step="any" className={inputCls} value={girlLat} onChange={(e) => setGirlLat(Number(e.target.value))} />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs text-slate-400">देशांतर</span>
              <input type="number" step="any" className={inputCls} value={girlLon} onChange={(e) => setGirlLon(Number(e.target.value))} />
            </label>
          </div>
        </div>
      </div>

      <button
        onClick={run}
        disabled={loading}
        className="mb-6 w-full rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-black hover:bg-amber-400 disabled:opacity-50"
      >
        {loading ? 'मिलान हो रहा है…' : 'मिलान करें'}
      </button>
      {error && <p className="mb-6 text-sm text-red-400">{error}</p>}

      {ashtakoot && (
        <div className="mb-6 rounded-xl border border-amber-500/25 bg-slate-900/40 p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-lg font-bold text-white">अष्टकूट मिलान</h3>
            <div className="text-center">
              <p className="text-3xl font-bold text-amber-400">{ashtakoot.totalScore}<span className="text-sm text-slate-500"> / 36</span></p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {Object.entries(ashtakoot.ashtakootScore).map(([key, k]) => (
              <div key={key} className="rounded-lg border border-slate-800 bg-black/30 p-3 text-center">
                <p className="text-xs text-slate-400">{KOOTA_LABELS[key] || key}</p>
                <p className={`text-lg font-bold ${k.hasDosha ? 'text-red-400' : 'text-white'}`}>
                  {k.score}<span className="text-xs text-slate-500">/{k.max}</span>
                </p>
                {k.pariharaApplied && <p className="text-[10px] text-emerald-400">परिहार ✓</p>}
              </div>
            ))}
          </div>
          <p className="mt-4 rounded-lg bg-black/30 p-3 text-sm leading-relaxed text-slate-300">{ashtakoot.finalConclusion}</p>
        </div>
      )}

      {synastry && (
        <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-lg font-bold text-white">गहन सिनेस्ट्री</h3>
            <p className="text-2xl font-bold text-emerald-400">{synastry.percentageScore}%</p>
          </div>
          {synastry.specialYogas.length > 0 && (
            <ul className="mb-4 space-y-1">
              {synastry.specialYogas.map((y, i) => (
                <li key={i} className="text-sm text-slate-300">✦ {y}</li>
              ))}
            </ul>
          )}
          {synastry.planetsInSameHouse.length > 0 && (
            <div className="rounded-lg bg-black/30 p-3">
              <p className="mb-2 text-xs font-semibold text-amber-300">समान भाव में ग्रह</p>
              {synastry.planetsInSameHouse.map((p, i) => (
                <p key={i} className="text-xs text-slate-400">{p.description}</p>
              ))}
            </div>
          )}
        </div>
      )}
    </ToolShell>
  );
}