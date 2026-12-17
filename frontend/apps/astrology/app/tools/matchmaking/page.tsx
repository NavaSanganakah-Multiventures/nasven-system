'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Frontend — Authentic Ashtakoot & Synastry Milan Studio
 * Rule 06 / Rule 12 compliant: Sub-250 lines.
 */

import { useState } from 'react';
import ToolShell from '@/components/ToolShell';
import CitySearchInput, { CityLocation } from '@/components/CitySearchInput';
import { calcAshtakoot, calcSynastry, MatchProfileInput } from '@/lib/tools';
import type { AshtakootResult, SynastryResult } from '@/lib/types';
import { HeartHandshake, CheckCircle2, AlertTriangle, ShieldCheck } from 'lucide-react';

const KOOTA_LABELS: Record<string, string> = {
  varna: 'वर्ण (1)',
  vashya: 'वश्य (2)',
  tara: 'तारा (3)',
  yoni: 'योनि (4)',
  grahaMaitri: 'ग्रह मैत्री (5)',
  gana: 'गण (6)',
  bhakoot: 'भकूट (7)',
  nadi: 'नाड़ी (8)',
};

export default function MatchmakingToolPage() {
  const [boyDateIST, setBoyDateIST] = useState('01/01/1990, 10:30:00 AM');
  const [boyLat, setBoyLat] = useState(28.6139);
  const [boyLon, setBoyLon] = useState(77.209);
  const [boyCity, setBoyCity] = useState('New Delhi');

  const [girlDateIST, setGirlDateIST] = useState('15/03/1993, 02:15:00 PM');
  const [girlLat, setGirlLat] = useState(22.7196);
  const [girlLon, setGirlLon] = useState(75.8577);
  const [girlCity, setGirlCity] = useState('Indore');

  const [ashtakoot, setAshtakoot] = useState<AshtakootResult | null>(null);
  const [synastry, setSynastry] = useState<SynastryResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const inputCls =
    'w-full rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-2 text-sm text-slate-100 outline-none focus:border-amber-500';

  const run = async () => {
    setLoading(true);
    setError('');
    const boyProfile: MatchProfileInput = { dateIST: boyDateIST, lat: boyLat, lon: boyLon };
    const girlProfile: MatchProfileInput = { dateIST: girlDateIST, lat: girlLat, lon: girlLon };

    try {
      const [aRes, sRes] = await Promise.all([
        calcAshtakoot({ boyProfile, girlProfile }),
        calcSynastry({ boyProfile, girlProfile }),
      ]);
      if (aRes.success && aRes.data) setAshtakoot(aRes.data);
      else setError(aRes.error?.message || 'मिलान गणना विफल रही।');
      if (sRes.success && sRes.data) setSynastry(sRes.data);
    } catch {
      setError('सर्वर से संपर्क नहीं हो सका।');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ToolShell
      title="वैदिक कुंडली मिलान एवं अष्टकूट विचार"
      subtitle="वर-वधु की जन्म तिथियां — 36-गुण अष्टकूट मिलान, नाड़ी/भकूट दोष परिहार एवं गहन सिनेस्ट्री।"
    >
      <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Boy Profile */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-5">
          <h2 className="mb-3 text-sm font-semibold text-amber-300">वर (लड़का) का विवरण</h2>
          <div className="space-y-3">
            <label className="block">
              <span className="mb-1 block text-xs text-slate-400">जन्म समय (DD/MM/YYYY, HH:MM:SS AM/PM)</span>
              <input aria-label="जन्म समय (DD/MM/YYYY, HH:MM:SS AM/PM)"
                className={inputCls}
                value={boyDateIST}
                onChange={(e) => setBoyDateIST(e.target.value)}
                placeholder="DD/MM/YYYY, HH:MM:SS AM/PM"
              />
            </label>
            <div>
              <span className="mb-1 block text-xs text-slate-400">जन्म स्थान नगर:</span>
              <CitySearchInput
                selectedCityName={boyCity}
                onSelect={(c) => {
                  setBoyLat(c.lat);
                  setBoyLon(c.lon);
                  setBoyCity(c.name);
                }}
              />
            </div>
          </div>
        </div>

        {/* Girl Profile */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-5">
          <h2 className="mb-3 text-sm font-semibold text-amber-300">वधु (लड़की) का विवरण</h2>
          <div className="space-y-3">
            <label className="block">
              <span className="mb-1 block text-xs text-slate-400">जन्म समय (DD/MM/YYYY, HH:MM:SS AM/PM)</span>
              <input aria-label="जन्म समय (DD/MM/YYYY, HH:MM:SS AM/PM)"
                className={inputCls}
                value={girlDateIST}
                onChange={(e) => setGirlDateIST(e.target.value)}
                placeholder="DD/MM/YYYY, HH:MM:SS AM/PM"
              />
            </label>
            <div>
              <span className="mb-1 block text-xs text-slate-400">जन्म स्थान नगर:</span>
              <CitySearchInput
                selectedCityName={girlCity}
                onSelect={(c) => {
                  setGirlLat(c.lat);
                  setGirlLon(c.lon);
                  setGirlCity(c.name);
                }}
              />
            </div>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={run}
        disabled={loading}
        className="mb-6 w-full rounded-lg bg-amber-500 py-2.5 text-sm font-semibold text-accent-contrast hover:bg-amber-400 disabled:opacity-50"
      >
        {loading ? 'मिलान हो रहा है…' : 'कुंडली मिलान करें'}
      </button>

      {error && <p className="mb-6 text-sm text-red-400">{error}</p>}

      {ashtakoot && (
        <div className="mb-6 rounded-xl border border-amber-500/30 bg-slate-900/50 p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
            <div>
              <h2 className="text-lg font-bold text-white">अष्टकूट गुण मिलान</h2>
              <p className="text-xs text-slate-400">
                वर: {ashtakoot.boyDetails.moonSign} ({ashtakoot.boyDetails.nakshatra} पाद {ashtakoot.boyDetails.pada}) • 
                वधु: {ashtakoot.girlDetails.moonSign} ({ashtakoot.girlDetails.nakshatra} पाद {ashtakoot.girlDetails.pada})
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  ashtakoot.totalScore >= 28
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : ashtakoot.totalScore >= 18
                      ? 'bg-amber-500/20 text-amber-300'
                      : 'bg-red-500/20 text-red-300'
                }`}
              >
                {ashtakoot.totalScore >= 28 ? 'अति उत्तम मिलान' : ashtakoot.totalScore >= 18 ? 'मध्यम/स्वीकार्य' : 'अशुभ मिलान'}
              </span>
              <p className="text-3xl font-bold text-amber-400 font-mono">
                {ashtakoot.totalScore}<span className="text-sm text-slate-500"> / 36</span>
              </p>
            </div>
          </div>

          {/* 8 Kootas */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {Object.entries(ashtakoot.ashtakootScore).map(([key, k]) => (
              <div key={key} className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 text-center">
                <p className="text-xs text-slate-400">{KOOTA_LABELS[key] || key}</p>
                <p className={`text-xl font-bold font-mono my-1 ${k.hasDosha ? 'text-red-400' : 'text-white'}`}>
                  {k.score}<span className="text-xs text-slate-500">/{k.max}</span>
                </p>
                {k.pariharaApplied ? (
                  <span className="inline-flex items-center gap-0.5 rounded bg-emerald-950/50 px-1.5 py-0.5 text-[10px] text-emerald-400">
                    <ShieldCheck className="h-3 w-3" /> परिहार लागू
                  </span>
                ) : k.hasDosha ? (
                  <span className="inline-flex items-center gap-0.5 rounded bg-red-950/50 px-1.5 py-0.5 text-[10px] text-red-400">
                    <AlertTriangle className="h-3 w-3" /> दोष
                  </span>
                ) : (
                  <span className="text-[10px] text-slate-500">शुभ</span>
                )}
              </div>
            ))}
          </div>

          <div className="mt-4 rounded-lg bg-slate-950/60 p-3 text-sm leading-relaxed text-slate-200 border border-slate-800">
            <strong className="block text-amber-300 mb-1">ज्योतिषीय निष्कर्ष:</strong>
            {ashtakoot.finalConclusion}
          </div>
        </div>
      )}

      {synastry && (
        <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-5">
          <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2">
            <h2 className="text-base font-semibold text-white">ग्रह दृष्टि साम्य (Synastry)</h2>
            <span className="text-xl font-bold text-emerald-400 font-mono">{synastry.percentageScore}% सामंजस्य</span>
          </div>
          {synastry.specialYogas?.length > 0 && (
            <ul className="mb-3 space-y-1">
              {synastry.specialYogas.map((y, i) => (
                <li key={i} className="text-xs text-slate-300">✦ {y}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </ToolShell>
  );
}
