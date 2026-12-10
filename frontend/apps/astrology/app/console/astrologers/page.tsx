'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ShieldAlert, CheckCircle2, XCircle, RefreshCw, ArrowLeft } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { fetchMe } from '@/lib/auth';
import {
  listAdminAstrologers,
  updateAdminAstrologer,
  type Astrologer,
  type KycStatus,
} from '@/lib/astrologers';

const FILTERS: Array<'ALL' | KycStatus> = ['ALL', 'PENDING', 'VERIFIED', 'REJECTED', 'SUSPENDED'];

export default function ManageAstrologersPage() {
  const { isLoggedIn, isAuthReady, isAuthChecking, isLoggingOut } = useAuth();
  const authSettled = isAuthReady && !isAuthChecking;
  const [filter, setFilter] = useState<'ALL' | KycStatus>('ALL');
  const [items, setItems] = useState<Astrologer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);
  const [commissionDrafts, setCommissionDrafts] = useState<Record<string, string>>({});
  const [isSuperadmin, setIsSuperadmin] = useState(false);
  const [gateChecked, setGateChecked] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!authSettled || !isLoggedIn) return;
    let active = true;
    fetchMe().then((res) => {
      if (!active) return;
      setIsSuperadmin(Boolean(res.success && res.data?.user.is_superadmin));
      setGateChecked(true);
    });
    return () => {
      active = false;
    };
  }, [authSettled, isLoggedIn]);

  useEffect(() => {
    if (!isSuperadmin) return;
    let active = true;
    listAdminAstrologers(filter).then((res) => {
      if (!active) return;
      setLoading(false);
      if (res.success && res.data?.astrologers) {
        setItems(res.data.astrologers);
        setError('');
      } else {
        setError(res.error?.message || 'à¤œà¥à¤¯à¥‹à¤¤à¤¿à¤·à¥€ à¤¸à¥‚à¤šà¥€ à¤²à¥‹à¤¡ à¤¨à¤¹à¥€à¤‚ à¤¹à¥‹ à¤¸à¤•à¥€à¥¤');
      }
    });
    return () => {
      active = false;
    };
  }, [isSuperadmin, filter, reloadKey]);

  const apply = async (
    id: string,
    patch: { kycStatus?: KycStatus; isActive?: boolean; commissionPercent?: number }
  ) => {
    setSavingId(id);
    const res = await updateAdminAstrologer(id, patch);
    setSavingId(null);
    if (res.success && res.data?.astrologer) {
      setItems((prev) => prev.map((row) => (row.id === id ? res.data!.astrologer : row)));
    } else {
      setError(res.error?.message || 'à¤…à¤ªà¤¡à¥‡à¤Ÿ à¤µà¤¿à¤«à¤² à¤°à¤¹à¤¾à¥¤');
    }
  };

  if (isLoggingOut) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-14 text-center">
        <p className="text-sm text-slate-300">à¤²à¥‰à¤—à¤†à¤‰à¤Ÿ à¤¹à¥‹ à¤°à¤¹à¤¾ à¤¹à¥ˆâ€¦</p>
      </main>
    );
  }

  if (!authSettled || (isLoggedIn && !gateChecked)) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-14 text-center">
        <p className="text-sm text-slate-400">à¤²à¥‹à¤¡ à¤¹à¥‹ à¤°à¤¹à¤¾ à¤¹à¥ˆâ€¦</p>
      </main>
    );
  }

  if (!isLoggedIn || !isSuperadmin) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-14 text-center">
        <ShieldAlert className="mx-auto mb-3 h-10 w-10 text-amber-400" />
        <h1 className="text-xl font-bold text-white">
          {isLoggedIn ? 'à¤¯à¤¹ à¤ªà¥ƒà¤·à¥à¤  à¤•à¥‡à¤µà¤² à¤®à¥à¤–à¥à¤¯ à¤à¤¡à¤®à¤¿à¤¨ à¤•à¥‡ à¤²à¤¿à¤ à¤¹à¥ˆ' : 'à¤¸à¥à¤ªà¤°à¤à¤¡à¤®à¤¿à¤¨ à¤²à¥‰à¤—à¤¿à¤¨ à¤†à¤µà¤¶à¥à¤¯à¤• à¤¹à¥ˆ'}
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          {isLoggedIn
            ? 'à¤œà¥à¤¯à¥‹à¤¤à¤¿à¤·à¥€ à¤¸à¤¤à¥à¤¯à¤¾à¤ªà¤¨ à¤•à¤¾ à¤…à¤§à¤¿à¤•à¤¾à¤° à¤•à¥‡à¤µà¤² à¤¸à¥à¤ªà¤°à¤à¤¡à¤®à¤¿à¤¨ à¤•à¥‡ à¤ªà¤¾à¤¸ à¤¹à¥ˆà¥¤'
            : 'à¤•à¥ƒà¤ªà¤¯à¤¾ à¤ªà¤¹à¤²à¥‡ à¤®à¤¾à¤¸à¥à¤Ÿà¤° à¤à¤¡à¤®à¤¿à¤¨ à¤–à¤¾à¤¤à¥‡ à¤¸à¥‡ à¤²à¥‰à¤—à¤¿à¤¨ à¤•à¤°à¥‡à¤‚à¥¤'}
        </p>
        <Link
          href={isLoggedIn ? '/console' : '/login?next=/console/astrologers'}
          className="mt-5 inline-block rounded-lg bg-amber-500 px-5 py-2 text-sm font-semibold text-black"
        >
          {isLoggedIn ? 'à¤…à¤ªà¥‰à¤‡à¤‚à¤Ÿà¤®à¥‡à¤‚à¤Ÿ à¤ªà¥à¤°à¤¬à¤‚à¤§à¤¨' : 'à¤²à¥‰à¤—à¤¿à¤¨ à¤•à¤°à¥‡à¤‚'}
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/console" className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-amber-300">
            <ArrowLeft className="h-3.5 w-3.5" /> à¤…à¤ªà¥‰à¤‡à¤‚à¤Ÿà¤®à¥‡à¤‚à¤Ÿ à¤ªà¥à¤°à¤¬à¤‚à¤§à¤¨
          </Link>
          <h1 className="mt-1 text-2xl font-bold text-white">à¤œà¥à¤¯à¥‹à¤¤à¤¿à¤·à¥€ à¤¸à¤¤à¥à¤¯à¤¾à¤ªà¤¨ (Admin)</h1>
          <p className="text-xs text-slate-400">KYC à¤¸à¤¤à¥à¤¯à¤¾à¤ªà¤¨, à¤•à¤®à¥€à¤¶à¤¨ à¤”à¤° à¤¸à¤•à¥à¤°à¤¿à¤¯à¤¤à¤¾ à¤ªà¥à¤°à¤¬à¤‚à¤§à¤¿à¤¤ à¤•à¤°à¥‡à¤‚à¥¤</p>
        </div>
        <button
          type="button"
          onClick={() => setReloadKey((n) => n + 1)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:text-white"
        >
          <RefreshCw className="h-3.5 w-3.5" /> à¤°à¥€à¤«à¥à¤°à¥‡à¤¶
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setFilter(status)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              filter === status ? 'bg-amber-500 text-black' : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
          >
            {status}
          </button>
        ))}
      </div>

      {error && <p className="rounded-lg border border-red-500/30 bg-red-950/20 p-3 text-xs text-red-300">{error}</p>}
      {loading && <p className="text-sm text-slate-400">à¤²à¥‹à¤¡ à¤¹à¥‹ à¤°à¤¹à¤¾ à¤¹à¥ˆâ€¦</p>}
      {!loading && items.length === 0 && !error && (
        <p className="text-sm text-slate-400">à¤‡à¤¸ à¤¶à¥à¤°à¥‡à¤£à¥€ à¤®à¥‡à¤‚ à¤•à¥‹à¤ˆ à¤œà¥à¤¯à¥‹à¤¤à¤¿à¤·à¥€ à¤¨à¤¹à¥€à¤‚ à¤¹à¥ˆà¥¤</p>
      )}

      <div className="space-y-3">
        {items.map((astrologer) => (
          <div key={astrologer.id} className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
              <div>
                <span className="text-sm font-semibold text-white">{astrologer.display_name}</span>
                <span className="ml-2 text-slate-400">
                  {astrologer.experience_years} à¤µà¤°à¥à¤· â€¢ {astrologer.languages.join(', ')}
                </span>
              </div>
              <span className="rounded-full bg-slate-800 px-2.5 py-0.5 font-semibold text-white">
                {astrologer.kyc_status} â€¢ {astrologer.is_active ? 'ACTIVE' : 'INACTIVE'}
              </span>
            </div>

            {astrologer.bio && <p className="text-slate-400">{astrologer.bio}</p>}

            <div className="flex flex-wrap items-end gap-2">
              <label className="block">
                <span className="mb-1 block text-[10px] text-slate-400">à¤•à¤®à¥€à¤¶à¤¨ %</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={commissionDrafts[astrologer.id] ?? String(astrologer.commission_percent)}
                  onChange={(e) => setCommissionDrafts((p) => ({ ...p, [astrologer.id]: e.target.value }))}
                  className="w-24 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-slate-200"
                />
              </label>
              <button
                type="button"
                disabled={savingId === astrologer.id}
                onClick={() =>
                  void apply(astrologer.id, {
                    commissionPercent: Number(
                      commissionDrafts[astrologer.id] ?? astrologer.commission_percent
                    ),
                  })
                }
                className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 font-semibold text-white hover:border-amber-500 disabled:opacity-50"
              >
                à¤•à¤®à¥€à¤¶à¤¨ à¤¸à¤¹à¥‡à¤œà¥‡à¤‚
              </button>

              <button
                type="button"
                disabled={savingId === astrologer.id}
                onClick={() => void apply(astrologer.id, { kycStatus: 'VERIFIED' })}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 font-semibold text-emerald-300 disabled:opacity-50"
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> à¤¸à¤¤à¥à¤¯à¤¾à¤ªà¤¿à¤¤ à¤•à¤°à¥‡à¤‚
              </button>
              <button
                type="button"
                disabled={savingId === astrologer.id}
                onClick={() => void apply(astrologer.id, { kycStatus: 'REJECTED' })}
                className="inline-flex items-center gap-1 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-1.5 font-semibold text-red-300 disabled:opacity-50"
              >
                <XCircle className="h-3.5 w-3.5" /> à¤…à¤¸à¥à¤µà¥€à¤•à¤¾à¤° à¤•à¤°à¥‡à¤‚
              </button>
              <button
                type="button"
                disabled={savingId === astrologer.id}
                onClick={() => void apply(astrologer.id, { isActive: !astrologer.is_active })}
                className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 font-semibold text-white hover:border-amber-500 disabled:opacity-50"
              >
                {astrologer.is_active ? 'à¤¨à¤¿à¤·à¥à¤•à¥à¤°à¤¿à¤¯ à¤•à¤°à¥‡à¤‚' : 'à¤¸à¤•à¥à¤°à¤¿à¤¯ à¤•à¤°à¥‡à¤‚'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
