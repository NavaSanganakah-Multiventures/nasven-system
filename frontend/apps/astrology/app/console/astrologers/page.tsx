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
        setError(res.error?.message || 'ज्योतिषी सूची लोड नहीं हो सकी।');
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
      setError(res.error?.message || 'अपडेट विफल रहा।');
    }
  };

  if (isLoggingOut) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-14 text-center">
        <p className="text-sm text-slate-300">लॉगआउट हो रहा है…</p>
      </main>
    );
  }

  if (!authSettled || (isLoggedIn && !gateChecked)) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-14 text-center">
        <p className="text-sm text-slate-400">लोड हो रहा है…</p>
      </main>
    );
  }

  if (!isLoggedIn || !isSuperadmin) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-14 text-center">
        <ShieldAlert className="mx-auto mb-3 h-10 w-10 text-amber-400" />
        <h1 className="text-xl font-bold text-white">
          {isLoggedIn ? 'यह पृष्ठ केवल मुख्य एडमिन के लिए है' : 'सुपरएडमिन लॉगिन आवश्यक है'}
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          {isLoggedIn
            ? 'ज्योतिषी सत्यापन का अधिकार केवल सुपरएडमिन के पास है।'
            : 'कृपया पहले मास्टर एडमिन खाते से लॉगिन करें।'}
        </p>
        <Link
          href={isLoggedIn ? '/console' : '/login?next=/console/astrologers'}
          className="mt-5 inline-block rounded-lg bg-amber-500 px-5 py-2 text-sm font-semibold text-accent-contrast"
        >
          {isLoggedIn ? 'अपॉइंटमेंट प्रबंधन' : 'लॉगिन करें'}
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/console" className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-amber-300">
            <ArrowLeft className="h-3.5 w-3.5" /> अपॉइंटमेंट प्रबंधन
          </Link>
          <h1 className="mt-1 text-2xl font-bold text-white">ज्योतिषी सत्यापन (Admin)</h1>
          <p className="text-xs text-slate-400">KYC सत्यापन, कमीशन और सक्रियता प्रबंधित करें।</p>
        </div>
        <button
          type="button"
          onClick={() => setReloadKey((n) => n + 1)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:text-white"
        >
          <RefreshCw className="h-3.5 w-3.5" /> रीफ्रेश
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setFilter(status)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              filter === status ? 'bg-amber-500 text-accent-contrast' : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
          >
            {status}
          </button>
        ))}
      </div>

      {error && <p className="rounded-lg border border-red-500/30 bg-red-950/20 p-3 text-xs text-red-300">{error}</p>}
      {loading && <p className="text-sm text-slate-400">लोड हो रहा है…</p>}
      {!loading && items.length === 0 && !error && (
        <p className="text-sm text-slate-400">इस श्रेणी में कोई ज्योतिषी नहीं है।</p>
      )}

      <div className="space-y-3">
        {items.map((astrologer) => (
          <div key={astrologer.id} className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
              <div>
                <span className="text-sm font-semibold text-white">{astrologer.display_name}</span>
                <span className="ml-2 text-slate-400">
                  {astrologer.experience_years} वर्ष • {astrologer.languages.join(', ')}
                </span>
              </div>
              <span className="rounded-full bg-slate-800 px-2.5 py-0.5 font-semibold text-white">
                {astrologer.kyc_status} • {astrologer.is_active ? 'ACTIVE' : 'INACTIVE'}
              </span>
            </div>

            {astrologer.bio && <p className="text-slate-400">{astrologer.bio}</p>}

            <div className="flex flex-wrap items-end gap-2">
              <label className="block">
                <span className="mb-1 block text-[10px] text-slate-400">कमीशन %</span>
                <input aria-label="कमीशन %"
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
                कमीशन सहेजें
              </button>

              <button
                type="button"
                disabled={savingId === astrologer.id}
                onClick={() => void apply(astrologer.id, { kycStatus: 'VERIFIED' })}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 font-semibold text-emerald-300 disabled:opacity-50"
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> सत्यापित करें
              </button>
              <button
                type="button"
                disabled={savingId === astrologer.id}
                onClick={() => void apply(astrologer.id, { kycStatus: 'REJECTED' })}
                className="inline-flex items-center gap-1 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-1.5 font-semibold text-red-300 disabled:opacity-50"
              >
                <XCircle className="h-3.5 w-3.5" /> अस्वीकार करें
              </button>
              <button
                type="button"
                disabled={savingId === astrologer.id}
                onClick={() => void apply(astrologer.id, { isActive: !astrologer.is_active })}
                className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 font-semibold text-white hover:border-amber-500 disabled:opacity-50"
              >
                {astrologer.is_active ? 'निष्क्रिय करें' : 'सक्रिय करें'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
