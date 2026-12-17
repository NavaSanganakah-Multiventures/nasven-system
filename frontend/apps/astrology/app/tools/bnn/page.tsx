'use client';

import { useState, FormEvent } from 'react';
import ToolShell from '@/components/ToolShell';
import { calcBnnYogas, calcBnnTiming, calcBnnCareerMarriage } from '@/lib/tools';

export default function BnnToolPage() {
  const [dateString, setDateString] = useState('1994-05-12');
  const [targetAge, setTargetAge] = useState(32);
  const [gender, setGender] = useState<'male' | 'female'>('male');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [yogasRes, setYogasRes] = useState<Awaited<ReturnType<typeof calcBnnYogas>>['data'] | null>(null);
  const [timingRes, setTimingRes] = useState<Awaited<ReturnType<typeof calcBnnTiming>>['data'] | null>(null);
  const [lifeRes, setLifeRes] = useState<Awaited<ReturnType<typeof calcBnnCareerMarriage>>['data'] | null>(null);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const [y, t, l] = await Promise.all([
        calcBnnYogas({ dateString }),
        calcBnnTiming({ dateString, targetAge }),
        calcBnnCareerMarriage({ dateString, gender }),
      ]);
      if (y.success) setYogasRes(y.data || null);
      if (t.success) setTimingRes(t.data || null);
      if (l.success) setLifeRes(l.data || null);
      if (!y.success && !t.success && !l.success) {
        setError(y.error?.message || t.error?.message || l.error?.message || 'भृगु नंदी नाड़ी गणना विफल रही।');
      }
    } catch {
      setError('सर्वर से संपर्क नहीं हो सका।');
    } finally {
      setLoading(false);
    }
  };

  const inputCls =
    'w-full rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-2 text-sm text-slate-100 outline-none focus:border-amber-500';

  return (
    <ToolShell
      title="भृगु नंदी नाड़ी (BNN) विश्लेषण"
      subtitle="बिना लग्न समय के केवल जन्म-तिथि से ग्रह-योग, गुरु वर्ष-प्रगति (Jupiter Progression) एवं करियर-विवाह कारक अध्ययन।"
    >
      <form action="#" onSubmit={onSubmit} className="mb-6 grid grid-cols-1 gap-4 rounded-xl border border-slate-800 bg-slate-900/40 p-5 md:grid-cols-4">
        <label className="block">
          <span className="mb-1 block text-xs text-slate-400">जन्म तिथि</span>
          <input aria-label="जन्म तिथि" type="date" className={inputCls} value={dateString} onChange={(e) => setDateString(e.target.value)} required />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-slate-400">लक्षित आयु (वर्ष)</span>
          <input aria-label="लक्षित आयु (वर्ष)" type="number" min={1} max={120} className={inputCls} value={targetAge} onChange={(e) => setTargetAge(Number(e.target.value))} required />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-slate-400">जातक वर्ग</span>
          <select aria-label="जातक वर्ग" className={inputCls} value={gender} onChange={(e) => setGender(e.target.value as 'male' | 'female')}>
            <option value="male">पुरुष (Male — कर्म कारक शनि)</option>
            <option value="female">स्त्री (Female — विवाह कारक गुरु)</option>
          </select>
        </label>
        <div className="flex items-end">
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-amber-500 py-2 text-sm font-semibold text-accent-contrast hover:bg-amber-400 disabled:opacity-50"
          >
            {loading ? 'गणना हो रही है…' : 'नाड़ी गणना करें'}
          </button>
        </div>
        {error && <p className="col-span-full text-sm text-red-400">{error}</p>}
      </form>

      <div className="space-y-6">
        {yogasRes?.planetaryPositions && (
          <section className="rounded-xl border border-slate-800 bg-slate-900/40 p-5">
            <h2 className="mb-3 text-base font-semibold text-amber-300">ग्रह राशि स्थिति (BNN बेस)</h2>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-5">
              {Object.entries(yogasRes.planetaryPositions).map(([p, sign]) => (
                <div key={p} className="rounded-lg border border-slate-800 bg-slate-950/60 p-2.5 text-xs">
                  <span className="block text-slate-400">{p}</span>
                  <span className="font-semibold text-white">{sign}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {lifeRes && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-5">
              <h3 className="text-sm font-semibold text-amber-300">करियर व कर्म विचार ({lifeRes.career.karaka || 'शनि'})</h3>
              <p className="mt-2 text-sm text-slate-200">{lifeRes.career.prediction}</p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-5">
              <h3 className="text-sm font-semibold text-amber-300">विवाह व सहजीवन ({lifeRes.marriage.karaka || 'शुक्र/मंगल'})</h3>
              <p className="mt-2 text-sm text-slate-200">{lifeRes.marriage.prediction}</p>
            </div>
          </div>
        )}

        {timingRes && (
          <section className="rounded-xl border border-slate-800 bg-slate-900/50 p-5">
            <h2 className="text-base font-semibold text-white">
              आयु {targetAge} वर्ष प्रगति — गुरु राशि: <span className="text-amber-300">{timingRes.progressedJupiterSign}</span>
            </h2>
            <p className="mt-2 text-sm text-slate-200">{timingRes.prediction}</p>
            {timingRes.impactingPlanets?.length > 0 && (
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {timingRes.impactingPlanets.map((row, idx) => (
                  <div key={idx} className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 text-xs">
                    <strong className="text-amber-300">{row.planet}</strong>
                    {row.relationship && <span className="text-slate-400"> ({row.relationship})</span>}
                    <p className="mt-1 text-slate-300">{row.effect}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {yogasRes?.bhriguYogas && yogasRes.bhriguYogas.length > 0 && (
          <section className="rounded-xl border border-slate-800 bg-slate-900/40 p-5">
            <h2 className="mb-3 text-base font-semibold text-white">भृगु नंदी नाड़ी योग</h2>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {yogasRes.bhriguYogas.map((y, idx) => (
                <div key={idx} className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                  <div className="flex items-center justify-between text-xs">
                    <strong className="text-amber-300">{y.yogaName}</strong>
                    <span className="text-slate-400">{y.planetsInvolved}</span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500">{y.relationship}</p>
                  <p className="mt-2 text-xs text-slate-300">{y.prediction}</p>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </ToolShell>
  );
}
