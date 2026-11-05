'use client';

// Astrology NASA — Dashboard (API key, plan/usage, saved kundlis)

import { useEffect, useState, FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { fetchMe } from '@/lib/auth';
import { listKundlis, saveKundli } from '@/lib/tools';
import { useAuth } from '@/components/AuthProvider';
import ApiKeyCard from '@/components/ApiKeyCard';
import type { MeResult, SavedKundli } from '@/lib/types';

export default function DashboardPage() {
  const router = useRouter();
  const { isLoggedIn } = useAuth();
  const [me, setMe] = useState<MeResult | null>(null);
  const [kundlis, setKundlis] = useState<SavedKundli[]>([]);
  const [loading, setLoading] = useState(true);

  const [kName, setKName] = useState('');
  const [kDob, setKDob] = useState('1990-01-01');
  const [kTob, setKTob] = useState('10:30');
  const [kLat, setKLat] = useState(28.6139);
  const [kLon, setKLon] = useState(77.209);
  const [kSaveMsg, setKSaveMsg] = useState('');
  const [kSaveErr, setKSaveErr] = useState('');

  const load = () => {
    setLoading(true);
    fetchMe().then((res) => {
      if (res.success && res.data) setMe(res.data);
      setLoading(false);
    });
    listKundlis().then((res) => {
      if (res.success && res.data) setKundlis(res.data);
    });
  };

  useEffect(() => {
    if (!isLoggedIn) {
      router.replace('/login');
      return;
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoggedIn]);

  const saveK = async (e: FormEvent) => {
    e.preventDefault();
    setKSaveMsg('');
    setKSaveErr('');
    const res = await saveKundli({
      name: kName,
      dateOfBirth: kDob,
      timeOfBirth: kTob,
      latitude: kLat,
      longitude: kLon,
      timezone: 5.5,
      chartData: {},
    });
    if (res.success) {
      setKSaveMsg('कुंडली सहेजी गई ✅');
      setKName('');
      listKundlis().then((r) => r.success && r.data && setKundlis(r.data));
    } else {
      setKSaveErr(res.error?.message || 'कुंडली नहीं सहेजी जा सकी।');
    }
  };

  if (!isLoggedIn) return null;

  const inputCls =
    'w-full rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-2 text-sm text-slate-100 outline-none focus:border-amber-500';

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="mb-6 text-2xl font-bold text-white">डैशबोर्ड</h1>

      {loading ? (
        <p className="text-sm text-slate-400">लोड हो रहा है…</p>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <ApiKeyCard apiKey={me?.user.api_key || null} />

          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
            <h3 className="mb-3 text-sm font-semibold text-amber-300">योजना व उपयोग</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-400">योजना</span>
                <span className="font-semibold capitalize text-white">{me?.user.plan}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">डैशबोर्ड गणनाएँ (इस माह)</span>
                <span className="text-white">
                  {me?.usage.dashboard_calls} / {me?.limits.dashboard}
                </span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-emerald-500"
                  style={{
                    width: `${Math.min(100, me ? (me.usage.dashboard_calls / Math.max(1, me.limits.dashboard)) * 100 : 0)}%`,
                  }}
                />
              </div>

              <div className="flex justify-between pt-2">
                <span className="text-slate-400">API कॉल (इस माह)</span>
                <span className="text-white">
                  {me?.usage.api_calls} / {me?.limits.api}
                </span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-amber-500"
                  style={{
                    width: `${Math.min(100, me ? (me.usage.api_calls / Math.max(1, me.limits.api)) * 100 : 0)}%`,
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Save kundli */}
      <section className="mt-8 rounded-xl border border-slate-800 bg-slate-900/40 p-5">
        <h2 className="mb-4 text-lg font-semibold text-white">नई कुंडली सहेजें</h2>
        <form onSubmit={saveK} className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <label className="block">
            <span className="mb-1 block text-xs text-slate-400">नाम</span>
            <input className={inputCls} value={kName} onChange={(e) => setKName(e.target.value)} required />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-slate-400">जन्म तिथि</span>
            <input type="date" className={inputCls} value={kDob} onChange={(e) => setKDob(e.target.value)} required />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-slate-400">जन्म समय</span>
            <input type="time" className={inputCls} value={kTob} onChange={(e) => setKTob(e.target.value)} required />
          </label>
          <div className="col-span-2 grid grid-cols-2 gap-3 md:col-span-2">
            <label className="block">
              <span className="mb-1 block text-xs text-slate-400">अक्षांश</span>
              <input type="number" step="any" className={inputCls} value={kLat} onChange={(e) => setKLat(Number(e.target.value))} required />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs text-slate-400">देशांतर</span>
              <input type="number" step="any" className={inputCls} value={kLon} onChange={(e) => setKLon(Number(e.target.value))} required />
            </label>
          </div>
          <button
            type="submit"
            className="col-span-2 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-black hover:bg-amber-400 md:col-span-4"
          >
            सहेजें
          </button>
        </form>
        {kSaveMsg && <p className="mt-3 text-sm text-emerald-400">{kSaveMsg}</p>}
        {kSaveErr && <p className="mt-3 text-sm text-red-400">{kSaveErr}</p>}
      </section>

      {/* Saved kundlis */}
      <section className="mt-8">
        <h2 className="mb-4 text-lg font-semibold text-white">सहेजी गई कुंडलियाँ</h2>
        {kundlis.length === 0 ? (
          <p className="text-sm text-slate-500">अभी कोई कुंडली सहेजी नहीं गई है।</p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {kundlis.map((k) => (
              <div key={k.id} className="rounded-xl border border-slate-800 bg-slate-900/40 p-4">
                <h3 className="mb-1 font-semibold text-white">{k.name}</h3>
                <p className="text-xs text-slate-400">
                  {k.date_of_birth} • {k.time_of_birth}
                </p>
                <p className="text-xs text-slate-500">
                  {k.latitude}°, {k.longitude}°
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}