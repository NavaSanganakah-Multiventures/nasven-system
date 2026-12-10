'use client';

// Astrology NASA â€” Dashboard (API key, plan/usage, saved kundlis)

import { useEffect, useState, FormEvent } from 'react';
import Link from 'next/link';
import { fetchMe } from '@/lib/auth';
import { buildLoginUrl, getAccessToken, getRefreshToken } from '@/lib/api-client';
import { deleteKundli, listKundlis, saveKundli } from '@/lib/tools';
import { listMyConsultations, type AppointmentRecord } from '@/lib/consultations';
import { fetchBillingStatus, type UserBillingStatus } from '@/lib/billing';
import { useAuth } from '@/components/AuthProvider';
import ApiKeyCard from '@/components/ApiKeyCard';
import CitySearchInput from '@/components/CitySearchInput';
import MyConsultationsSection from '@/components/MyConsultationsSection';
import SavedKundlisSection from '@/components/SavedKundlisSection';
import SubscriptionStatusCard from '@/components/SubscriptionStatusCard';
import type { MeResult, SavedKundli } from '@/lib/types';

export default function DashboardPage() {
  const { isLoggedIn, isAuthReady, isAuthChecking, isLoggingOut, refreshUser } = useAuth();
  // A session check that is still running is not a logged-out state.
  const authSettled = isAuthReady && !isAuthChecking;
  const [me, setMe] = useState<MeResult | null>(null);
  const [billingStatus, setBillingStatus] = useState<UserBillingStatus | null>(null);
  const [kundlis, setKundlis] = useState<SavedKundli[]>([]);
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [kName, setKName] = useState('');
  const [kDob, setKDob] = useState('1990-01-01');
  const [kTob, setKTob] = useState('10:30');
  const [kLat, setKLat] = useState(28.6139);
  const [kLon, setKLon] = useState(77.209);
  const [kTz, setKTz] = useState(5.5);
  const [kCity, setKCity] = useState('New Delhi');
  const [kSaveMsg, setKSaveMsg] = useState('');
  const [kSaveErr, setKSaveErr] = useState('');
  // If the session check hangs (bad connection, blocked storage) the screen
  // must offer a way out instead of an endless "loading" sentence.
  const [slowCheck, setSlowCheck] = useState(false);

  useEffect(() => {
    if (authSettled) {
      const resetTimer = setTimeout(() => setSlowCheck(false), 0);
      return () => clearTimeout(resetTimer);
    }
    const timer = setTimeout(() => setSlowCheck(true), 12000);
    return () => clearTimeout(timer);
  }, [authSettled]);

  useEffect(() => {
    // Wait until the session check settles. Redirecting on the initial or
    // in-flight `isLoggedIn: false` sent freshly registered users back to
    // /login while their own session was still being verified.
    if (!authSettled || isLoggingOut) return;
    if (!isLoggedIn) {
      // A token that exists but could not be verified is a network problem,
      // not a logout. Bouncing here is what produced the "login -> dashboard
      // -> login again" loop; offer a retry instead.
      if (!getAccessToken() && !getRefreshToken()) {
        window.location.replace(buildLoginUrl('/dashboard', 'login_required'));
      }
      return;
    }
    let active = true;
    fetchMe().then((res) => {
      if (!active) return;
      if (res.success && res.data) setMe(res.data);
      setLoading(false);
    });
    listKundlis().then((res) => {
      if (active && res.success && res.data) setKundlis(res.data);
    });
    listMyConsultations().then((res) => {
      if (active && res.success && res.data?.appointments) setAppointments(res.data.appointments);
    });
    fetchBillingStatus()
      .then((status) => {
        if (active) setBillingStatus(status);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [authSettled, isLoggedIn, isLoggingOut]);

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
      timezone: kTz,
      chartData: {},
    });
    if (res.success) {
      setKSaveMsg('à¤•à¥à¤‚à¤¡à¤²à¥€ à¤¸à¤¹à¥‡à¤œà¥€ à¤—à¤ˆ âœ…');
      setKName('');
      listKundlis().then((r) => r.success && r.data && setKundlis(r.data));
    } else {
      setKSaveErr(res.error?.message || 'à¤•à¥à¤‚à¤¡à¤²à¥€ à¤¨à¤¹à¥€à¤‚ à¤¸à¤¹à¥‡à¤œà¥€ à¤œà¤¾ à¤¸à¤•à¥€à¥¤');
    }
  };

  const handleDeleteKundli = async (id: string) => {
    setDeletingId(id);
    setKSaveErr('');
    try {
      const res = await deleteKundli(id);
      if (res.success) {
        setKundlis((prev) => prev.filter((item) => item.id !== id));
      } else {
        setKSaveErr(res.error?.message || 'à¤•à¥à¤‚à¤¡à¤²à¥€ à¤¹à¤Ÿà¤¾à¤¨à¥‡ à¤®à¥‡à¤‚ à¤¸à¤®à¤¸à¥à¤¯à¤¾ à¤†à¤ˆà¥¤');
      }
    } catch {
      setKSaveErr('à¤•à¥à¤‚à¤¡à¤²à¥€ à¤¹à¤Ÿà¤¾à¤¨à¥‡ à¤•à¥‡ à¤²à¤¿à¤ à¤¸à¤°à¥à¤µà¤° à¤¸à¥‡ à¤¸à¤‚à¤ªà¤°à¥à¤• à¤¨à¤¹à¥€à¤‚ à¤¹à¥‹ à¤¸à¤•à¤¾à¥¤');
    } finally {
      setDeletingId(null);
    }
  };

  const retryProfile = async () => {
    setLoading(true);
    await refreshUser();
    const [res, bStatus] = await Promise.all([
      fetchMe(),
      fetchBillingStatus().catch(() => null),
    ]);
    if (res.success && res.data) setMe(res.data);
    if (bStatus) setBillingStatus(bStatus);
    setLoading(false);
  };

  if (isLoggingOut) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-12 text-center">
        <p className="text-sm text-slate-300">à¤²à¥‰à¤—à¤†à¤‰à¤Ÿ à¤¹à¥‹ à¤°à¤¹à¤¾ à¤¹à¥ˆâ€¦</p>
      </main>
    );
  }
  if (!authSettled) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-8">
        <p className="text-sm text-slate-400">à¤¸à¤¤à¥à¤° à¤œà¤¾à¤à¤šà¤¾ à¤œà¤¾ à¤°à¤¹à¤¾ à¤¹à¥ˆâ€¦</p>
        {!authSettled && slowCheck ? (
          <div className="mt-4 space-y-3 rounded-xl border border-amber-500/25 bg-amber-500/10 p-4 text-sm text-amber-200">
            <p>à¤¸à¤¤à¥à¤° à¤¸à¤¤à¥à¤¯à¤¾à¤ªà¤¨ à¤®à¥‡à¤‚ à¤¸à¤®à¤¯ à¤²à¤— à¤°à¤¹à¤¾ à¤¹à¥ˆà¥¤ à¤¨à¥‡à¤Ÿà¤µà¤°à¥à¤• à¤§à¥€à¤®à¤¾ à¤¹à¥‹ à¤¸à¤•à¤¤à¤¾ à¤¹à¥ˆà¥¤</p>
            <div className="flex flex-wrap gap-3">
              <a
                href="/login?next=/dashboard"
                className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-black hover:bg-amber-400"
              >
                à¤²à¥‰à¤—à¤¿à¤¨ à¤•à¤°à¥‡à¤‚
              </a>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="rounded-lg border border-amber-500/40 px-4 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/10"
              >
                à¤ªà¥à¤¨à¤ƒ à¤²à¥‹à¤¡ à¤•à¤°à¥‡à¤‚
              </button>
            </div>
          </div>
        ) : null}
      </main>
    );
  }
  if (!isLoggedIn) {
    // A missing credential is a plain "please log in", not a failed check.
    // Rendering the "unverified" card for a deliberate logout (or a guest)
    // told people their session was broken when they had simply signed out.
    if (!getAccessToken() && !getRefreshToken()) {
      return (
        <main className="mx-auto max-w-xl px-4 py-16 text-center">
          <h1 className="mb-2 text-xl font-bold text-white">à¤²à¥‰à¤—à¤¿à¤¨ à¤†à¤µà¤¶à¥à¤¯à¤• à¤¹à¥ˆ</h1>
          <p className="mb-6 text-sm text-slate-400">
            à¤¡à¥ˆà¤¶à¤¬à¥‹à¤°à¥à¤¡ à¤¦à¥‡à¤–à¤¨à¥‡ à¤•à¥‡ à¤²à¤¿à¤ à¤•à¥ƒà¤ªà¤¯à¤¾ à¤…à¤ªà¤¨à¥‡ à¤–à¤¾à¤¤à¥‡ à¤¸à¥‡ à¤²à¥‰à¤—à¤¿à¤¨ à¤•à¤°à¥‡à¤‚à¥¤
          </p>
          <a
            href="/login?next=/dashboard&reason=login_required"
            className="inline-block rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-semibold text-black hover:bg-amber-400"
          >
            à¤²à¥‰à¤—à¤¿à¤¨ à¤•à¤°à¥‡à¤‚
          </a>
        </main>
      );
    }
    // A credential exists but the gateway could not confirm it: keep the
    // session, explain the situation, offer a retry.
    return (
      <main className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="mb-2 text-xl font-bold text-white">à¤¸à¤¤à¥à¤° à¤¸à¤¤à¥à¤¯à¤¾à¤ªà¤¿à¤¤ à¤¨à¤¹à¥€à¤‚ à¤¹à¥‹ à¤¸à¤•à¤¾</h1>
        <p className="mb-6 text-sm text-slate-400">
          à¤†à¤ªà¤•à¤¾ à¤²à¥‰à¤—à¤¿à¤¨ à¤¸à¥à¤°à¤•à¥à¤·à¤¿à¤¤ à¤¹à¥ˆ, à¤ªà¤° à¤¸à¤°à¥à¤µà¤° à¤¸à¥‡ à¤ªà¥à¤·à¥à¤Ÿà¤¿ à¤¨à¤¹à¥€à¤‚ à¤¹à¥‹ à¤ªà¤¾à¤ˆà¥¤ à¤¨à¥‡à¤Ÿà¤µà¤°à¥à¤• à¤œà¤¾à¤à¤šà¤•à¤° à¤ªà¥à¤¨à¤ƒ à¤ªà¥à¤°à¤¯à¤¾à¤¸ à¤•à¤°à¥‡à¤‚à¥¤
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              void refreshUser();
            }}
            className="rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-black hover:bg-amber-400"
          >
            à¤«à¤¿à¤° à¤œà¤¾à¤à¤šà¥‡à¤‚
          </button>
          <a
            href="/login?next=/dashboard"
            className="rounded-lg border border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:border-amber-500"
          >
            à¤²à¥‰à¤—à¤¿à¤¨ à¤•à¤°à¥‡à¤‚
          </a>
        </div>
      </main>
    );
  }

  const inputCls =
    'w-full rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-2 text-sm text-slate-100 outline-none focus:border-amber-500';

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-white">à¤¡à¥ˆà¤¶à¤¬à¥‹à¤°à¥à¤¡</h1>
        {me?.user.is_superadmin && (
          <Link
            href="/console"
            className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3.5 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/20"
          >
            à¤ªà¤°à¤¾à¤®à¤°à¥à¤¶ à¤ªà¥à¤°à¤¬à¤‚à¤§à¤¨ (Admin) â†’
          </Link>
        )}
      </div>

      {loading ? (
        <p className="text-sm text-slate-400">à¤²à¥‹à¤¡ à¤¹à¥‹ à¤°à¤¹à¤¾ à¤¹à¥ˆâ€¦</p>
      ) : (
        <>
          {!me && (
            <div className="mb-4 rounded-xl border border-amber-500/25 bg-amber-500/10 p-4 text-sm text-amber-200">
              <p>à¤ªà¥à¤°à¥‹à¤«à¤¼à¤¾à¤‡à¤² à¤œà¤¾à¤¨à¤•à¤¾à¤°à¥€ à¤…à¤­à¥€ à¤²à¥‹à¤¡ à¤¨à¤¹à¥€à¤‚ à¤¹à¥‹ à¤¸à¤•à¥€ â€” à¤†à¤ªà¤•à¤¾ à¤²à¥‰à¤—à¤¿à¤¨ à¤¸à¥à¤°à¤•à¥à¤·à¤¿à¤¤ à¤¹à¥ˆà¥¤</p>
              <button
                type="button"
                onClick={() => void retryProfile()}
                className="mt-2 rounded-lg border border-amber-500/40 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/10"
              >
                à¤«à¤¿à¤° à¤œà¤¾à¤à¤šà¥‡à¤‚
              </button>
            </div>
          )}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <ApiKeyCard
            apiKey={me?.user.api_key || null}
            apiKeyLast4={me?.user.api_key_last4 || null}
            onRegenerated={() => void retryProfile()}
          />

          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
            <h3 className="mb-3 text-sm font-semibold text-amber-300">à¤¯à¥‹à¤œà¤¨à¤¾ à¤µ à¤‰à¤ªà¤¯à¥‹à¤—</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-400">à¤¯à¥‹à¤œà¤¨à¤¾</span>
                <span className="font-semibold capitalize text-white">{me?.user.plan}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">à¤¡à¥ˆà¤¶à¤¬à¥‹à¤°à¥à¤¡ à¤—à¤£à¤¨à¤¾à¤à¤ (à¤‡à¤¸ à¤®à¤¾à¤¹)</span>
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
                <span className="text-slate-400">API à¤•à¥‰à¤² (à¤‡à¤¸ à¤®à¤¾à¤¹)</span>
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
          <SubscriptionStatusCard
            currentPlan={me?.user.plan || 'free'}
            subscriptions={billingStatus?.subscriptions || []}
            recentPayments={billingStatus?.recentPayments || []}
            onRefresh={() => void retryProfile()}
          />
        </>
      )}

      {/* Save kundli */}
      <section className="mt-8 rounded-xl border border-slate-800 bg-slate-900/40 p-5">
        <h2 className="mb-4 text-lg font-semibold text-white">à¤¨à¤ˆ à¤•à¥à¤‚à¤¡à¤²à¥€ à¤¸à¤¹à¥‡à¤œà¥‡à¤‚</h2>
        <form onSubmit={saveK} className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <div className="col-span-2 md:col-span-4">
            <span className="mb-1 block text-xs text-slate-400">à¤œà¤¨à¥à¤® à¤¸à¥à¤¥à¤¾à¤¨ à¤šà¥à¤¨à¥‡à¤‚ (à¤‘à¤Ÿà¥‹ à¤…à¤•à¥à¤·à¤¾à¤‚à¤¶/à¤¦à¥‡à¤¶à¤¾à¤‚à¤¤à¤° à¤¹à¥‡à¤¤à¥)</span>
            <CitySearchInput
              selectedCityName={kCity}
              onSelect={(c) => {
                setKCity(c.name);
                setKLat(c.lat);
                setKLon(c.lon);
                setKTz(c.tz);
              }}
            />
          </div>
          <label className="block">
            <span className="mb-1 block text-xs text-slate-400">à¤¨à¤¾à¤®</span>
            <input className={inputCls} value={kName} onChange={(e) => setKName(e.target.value)} required />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-slate-400">à¤œà¤¨à¥à¤® à¤¤à¤¿à¤¥à¤¿</span>
            <input type="date" className={inputCls} value={kDob} onChange={(e) => setKDob(e.target.value)} required />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-slate-400">à¤œà¤¨à¥à¤® à¤¸à¤®à¤¯</span>
            <input type="time" className={inputCls} value={kTob} onChange={(e) => setKTob(e.target.value)} required />
          </label>
          <div className="col-span-2 grid grid-cols-3 gap-2 md:col-span-1">
            <label className="block">
              <span className="mb-1 block text-xs text-slate-400">à¤…à¤•à¥à¤·à¤¾à¤‚à¤¶</span>
              <input type="number" step="any" className={inputCls} value={kLat} onChange={(e) => setKLat(Number(e.target.value))} required />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs text-slate-400">à¤¦à¥‡à¤¶à¤¾à¤‚à¤¤à¤°</span>
              <input type="number" step="any" className={inputCls} value={kLon} onChange={(e) => setKLon(Number(e.target.value))} required />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs text-slate-400">TZ</span>
              <input type="number" step="any" className={inputCls} value={kTz} onChange={(e) => setKTz(Number(e.target.value))} required />
            </label>
          </div>
          <button
            type="submit"
            className="col-span-2 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-black hover:bg-amber-400 md:col-span-4"
          >
            à¤¸à¤¹à¥‡à¤œà¥‡à¤‚
          </button>
        </form>
        {kSaveMsg && <p className="mt-3 text-sm text-emerald-400">{kSaveMsg}</p>}
        {kSaveErr && <p className="mt-3 text-sm text-red-400">{kSaveErr}</p>}
      </section>

      <SavedKundlisSection
        kundlis={kundlis}
        deletingId={deletingId}
        onDelete={handleDeleteKundli}
      />

      <MyConsultationsSection appointments={appointments} />
    </main>
  );
}