'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ShieldAlert, CheckCircle2, RefreshCw } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { fetchMe } from '@/lib/auth';
import {
  listAdminConsultations,
  updateAdminConsultation,
  type AppointmentRecord,
  type AppointmentStatus,
} from '@/lib/consultations';

const FILTERS: Array<'ALL' | AppointmentStatus> = ['ALL', 'PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED'];

export default function ManageConsultationsPage() {
  const { isLoggedIn, isAuthReady, isAuthChecking, isLoggingOut } = useAuth();
  const authSettled = isAuthReady && !isAuthChecking;
  const [filter, setFilter] = useState<'ALL' | AppointmentStatus>('ALL');
  const [items, setItems] = useState<AppointmentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [meetingDrafts, setMeetingDrafts] = useState<Record<string, string>>({});
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  // The page is only for the master superadmin. Checking that up front means a
  // normal signed-in person never sees the admin controls (the API still
  // enforces the rule, this is the matching screen).
  const [adminRetry, setAdminRetry] = useState(0);
  const [adminCheck, setAdminCheck] = useState<{
    attempt: number;
    isSuperadmin: boolean;
    gateError: string;
  }>({ attempt: -1, isSuperadmin: false, gateError: '' });

  const checkingAdmin = Boolean(authSettled && isLoggedIn && adminCheck.attempt !== adminRetry);
  const isSuperadmin = Boolean(authSettled && isLoggedIn && adminCheck.attempt === adminRetry && adminCheck.isSuperadmin);
  const gateError = authSettled && isLoggedIn && adminCheck.attempt === adminRetry ? adminCheck.gateError : '';

  useEffect(() => {
    if (!authSettled || !isLoggedIn) {
      return;
    }
    let active = true;
    fetchMe().then((res) => {
      if (!active) return;
      if (res.success && res.data) {
        setAdminCheck({
          attempt: adminRetry,
          isSuperadmin: Boolean(res.data.user.is_superadmin),
          gateError: '',
        });
      } else {
        setAdminCheck({
          attempt: adminRetry,
          isSuperadmin: false,
          gateError: 'à¤à¤¡à¤®à¤¿à¤¨ à¤…à¤§à¤¿à¤•à¤¾à¤° à¤•à¥€ à¤ªà¥à¤·à¥à¤Ÿà¤¿ à¤¨à¤¹à¥€à¤‚ à¤¹à¥‹ à¤¸à¤•à¥€à¥¤ à¤•à¥ƒà¤ªà¤¯à¤¾ à¤ªà¥à¤¨à¤ƒ à¤ªà¥à¤°à¤¯à¤¾à¤¸ à¤•à¤°à¥‡à¤‚à¥¤',
        });
      }
    });
    return () => {
      active = false;
    };
  }, [authSettled, isLoggedIn, adminRetry]);

  const load = async (statusFilter = filter) => {
    setLoading(true);
    setError('');
    const res = await listAdminConsultations(statusFilter);
    setLoading(false);
    if (res.success && res.data?.appointments) {
      setItems(res.data.appointments);
    } else {
      setError(res.error?.message || 'à¤à¤¡à¤®à¤¿à¤¨ à¤…à¤ªà¥‰à¤‡à¤‚à¤Ÿà¤®à¥‡à¤‚à¤Ÿ à¤¸à¥‚à¤šà¥€ à¤²à¥‹à¤¡ à¤¨à¤¹à¥€à¤‚ à¤¹à¥‹ à¤¸à¤•à¥€à¥¤');
    }
  };

  useEffect(() => {
    if (!authSettled || !isLoggedIn || !isSuperadmin) return;
    let active = true;
    listAdminConsultations(filter).then((res) => {
      if (!active) return;
      setLoading(false);
      if (res.success && res.data?.appointments) {
        setItems(res.data.appointments);
        setError('');
      } else {
        setError(res.error?.message || 'à¤à¤¡à¤®à¤¿à¤¨ à¤…à¤ªà¥‰à¤‡à¤‚à¤Ÿà¤®à¥‡à¤‚à¤Ÿ à¤¸à¥‚à¤šà¥€ à¤²à¥‹à¤¡ à¤¨à¤¹à¥€à¤‚ à¤¹à¥‹ à¤¸à¤•à¥€à¥¤');
      }
    });
    return () => {
      active = false;
    };
  }, [authSettled, isLoggedIn, isSuperadmin, filter]);

  const applyUpdate = async (id: string, status: AppointmentStatus) => {
    setSavingId(id);
    const res = await updateAdminConsultation(id, {
      status,
      meetingLink: meetingDrafts[id] || undefined,
      adminNotes: noteDrafts[id] || undefined,
    });
    setSavingId(null);
    if (res.success && res.data?.appointment) {
      setItems((prev) => prev.map((row) => (row.id === id ? res.data!.appointment : row)));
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

  if (!authSettled || (isLoggedIn && checkingAdmin)) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-14 text-center">
        <p className="text-sm text-slate-400">à¤²à¥‹à¤¡ à¤¹à¥‹ à¤°à¤¹à¤¾ à¤¹à¥ˆâ€¦</p>
      </main>
    );
  }

  if (!isLoggedIn) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-14 text-center">
        <ShieldAlert className="mx-auto mb-3 h-10 w-10 text-amber-400" />
        <h1 className="text-xl font-bold text-white">à¤¸à¥à¤ªà¤°à¤à¤¡à¤®à¤¿à¤¨ à¤²à¥‰à¤—à¤¿à¤¨ à¤†à¤µà¤¶à¥à¤¯à¤• à¤¹à¥ˆ</h1>
        <p className="mt-2 text-sm text-slate-400">à¤•à¥ƒà¤ªà¤¯à¤¾ à¤ªà¤¹à¤²à¥‡ à¤®à¤¾à¤¸à¥à¤Ÿà¤° à¤à¤¡à¤®à¤¿à¤¨ à¤–à¤¾à¤¤à¥‡ à¤¸à¥‡ à¤²à¥‰à¤—à¤¿à¤¨ à¤•à¤°à¥‡à¤‚à¥¤</p>
        <Link href="/login?next=/console" className="mt-5 inline-block rounded-lg bg-amber-500 px-5 py-2 text-sm font-semibold text-black">
          à¤²à¥‰à¤—à¤¿à¤¨ à¤•à¤°à¥‡à¤‚
        </Link>
      </main>
    );
  }

  if (gateError) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-14 text-center">
        <ShieldAlert className="mx-auto mb-3 h-10 w-10 text-amber-400" />
        <h1 className="text-xl font-bold text-white">à¤à¤¡à¤®à¤¿à¤¨ à¤…à¤§à¤¿à¤•à¤¾à¤° à¤œà¤¾à¤à¤šà¥‡ à¤¨à¤¹à¥€à¤‚ à¤œà¤¾ à¤¸à¤•à¥‡</h1>
        <p className="mt-2 text-sm text-slate-400">{gateError}</p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => setAdminRetry((n) => n + 1)}
            className="rounded-lg bg-amber-500 px-5 py-2 text-sm font-semibold text-black hover:bg-amber-400"
          >
            à¤«à¤¿à¤° à¤œà¤¾à¤à¤šà¥‡à¤‚
          </button>
          <Link
            href="/dashboard"
            className="rounded-lg border border-slate-700 px-5 py-2 text-sm font-semibold text-slate-200 hover:border-amber-500"
          >
            à¤¡à¥ˆà¤¶à¤¬à¥‹à¤°à¥à¤¡
          </Link>
        </div>
      </main>
    );
  }

  if (!isSuperadmin) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-14 text-center">
        <ShieldAlert className="mx-auto mb-3 h-10 w-10 text-amber-400" />
        <h1 className="text-xl font-bold text-white">à¤¯à¤¹ à¤ªà¥ƒà¤·à¥à¤  à¤•à¥‡à¤µà¤² à¤®à¥à¤–à¥à¤¯ à¤à¤¡à¤®à¤¿à¤¨ à¤•à¥‡ à¤²à¤¿à¤ à¤¹à¥ˆ</h1>
        <p className="mt-2 text-sm text-slate-400">
          à¤†à¤ªà¤•à¤¾ à¤–à¤¾à¤¤à¤¾ à¤¸à¤¾à¤‡à¤¨-à¤‡à¤¨ à¤¹à¥ˆ, à¤ªà¤° à¤ªà¤°à¤¾à¤®à¤°à¥à¤¶ à¤ªà¥à¤°à¤¬à¤‚à¤§à¤¨ à¤•à¤¾ à¤…à¤§à¤¿à¤•à¤¾à¤° à¤•à¥‡à¤µà¤² à¤¸à¥à¤ªà¤°à¤à¤¡à¤®à¤¿à¤¨ à¤•à¥‡ à¤ªà¤¾à¤¸ à¤¹à¥ˆà¥¤
        </p>
        <Link href="/dashboard" className="mt-5 inline-block rounded-lg bg-amber-500 px-5 py-2 text-sm font-semibold text-black">
          à¤¡à¥ˆà¤¶à¤¬à¥‹à¤°à¥à¤¡ à¤ªà¤° à¤œà¤¾à¤à¤
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">à¤ªà¤°à¤¾à¤®à¤°à¥à¤¶ à¤…à¤ªà¥‰à¤‡à¤‚à¤Ÿà¤®à¥‡à¤‚à¤Ÿ à¤ªà¥à¤°à¤¬à¤‚à¤§à¤¨ (Admin)</h1>
          <p className="text-xs text-slate-400">à¤†à¤¨à¥‡ à¤µà¤¾à¤²à¥‡ à¤¸à¤­à¥€ à¤ªà¤°à¤¾à¤®à¤°à¥à¤¶ à¤…à¤¨à¥à¤°à¥‹à¤§à¥‹à¤‚ à¤•à¥‹ à¤¸à¥à¤µà¥€à¤•à¥ƒà¤¤, à¤ªà¥à¤¨à¤°à¥à¤¨à¤¿à¤°à¥à¤§à¤¾à¤°à¤¿à¤¤ à¤¯à¤¾ à¤ªà¥‚à¤°à¥à¤£ à¤•à¤°à¥‡à¤‚à¥¤</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/console/astrologers"
            className="rounded-lg border border-amber-500/40 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/10"
          >
            à¤œà¥à¤¯à¥‹à¤¤à¤¿à¤·à¥€ à¤¸à¤¤à¥à¤¯à¤¾à¤ªà¤¨
          </Link>
          <Link
            href="/console/reviews"
            className="rounded-lg border border-amber-500/40 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/10"
          >
            à¤¸à¤®à¥€à¤•à¥à¤·à¤¾ à¤ªà¥à¤°à¤¬à¤‚à¤§à¤¨
          </Link>
          <button
            type="button"
            onClick={() => void load(filter)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:text-white"
          >
            <RefreshCw className="h-3.5 w-3.5" /> à¤°à¥€à¤«à¥à¤°à¥‡à¤¶
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => { setFilter(f); setLoading(true); }}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              filter === f ? 'bg-amber-500 text-black' : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      {error && <p className="rounded-lg border border-red-500/30 bg-red-950/20 p-3 text-xs text-red-300">{error}</p>}
      {loading && <p className="text-sm text-slate-400">à¤²à¥‹à¤¡ à¤¹à¥‹ à¤°à¤¹à¤¾ à¤¹à¥ˆâ€¦</p>}

      <div className="space-y-4">
        {!loading && items.length === 0 && !error && (
          <p className="text-sm text-slate-400">à¤‡à¤¸ à¤¶à¥à¤°à¥‡à¤£à¥€ à¤®à¥‡à¤‚ à¤•à¥‹à¤ˆ à¤…à¤ªà¥‰à¤‡à¤‚à¤Ÿà¤®à¥‡à¤‚à¤Ÿ à¤¨à¤¹à¥€à¤‚ à¤¹à¥ˆà¥¤</p>
        )}
        {items.map((a) => (
          <div key={a.id} className="rounded-xl border border-slate-800 bg-slate-900/50 p-5 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
              <div>
                <span className="font-mono font-bold text-amber-300">{a.token}</span>{' '}
                <span className="ml-2 text-sm font-semibold text-white">{a.client_name}</span>
                <span className="ml-2 text-slate-400">({a.phone}{a.email ? ` â€¢ ${a.email}` : ''})</span>
                {a.source_channel === 'acharypdt' && (
                  <span className="ml-2 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                    acharypdt.com à¤¸à¥‡
                  </span>
                )}
              </div>
              <span className="rounded-full bg-slate-800 px-2.5 py-0.5 font-semibold text-white">
                {a.status} â€¢ {a.payment_status}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2 text-slate-300 md:grid-cols-3">
              <div><strong>à¤¶à¥à¤°à¥‡à¤£à¥€:</strong> {a.service_title || a.topic}</div>
              <div><strong>à¤¸à¥à¤²à¥‰à¤Ÿ:</strong> {a.preferred_date} â€¢ {a.preferred_slot} ({a.consultation_mode})</div>
              <div><strong>à¤œà¤¨à¥à¤®:</strong> {a.birth_date || '-'} {a.birth_time || ''} ({a.birth_place || '-'})</div>
            </div>
            {a.notes && <p className="rounded bg-slate-950/60 p-2 text-slate-400">à¤ªà¥à¤°à¤¶à¥à¤¨: {a.notes}</p>}

            <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
              <input
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-slate-200"
                placeholder="à¤®à¥€à¤Ÿà¤¿à¤‚à¤— / à¤•à¥‰à¤² à¤²à¤¿à¤‚à¤• (à¤¯à¤¦à¤¿ à¤¹à¥‹)"
                value={meetingDrafts[a.id] ?? a.meeting_link ?? ''}
                onChange={(e) => setMeetingDrafts((p) => ({ ...p, [a.id]: e.target.value }))}
              />
              <input
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-slate-200"
                placeholder="à¤†à¤šà¤¾à¤°à¥à¤¯ / à¤Ÿà¥€à¤® à¤¨à¥‹à¤Ÿ"
                value={noteDrafts[a.id] ?? a.admin_notes ?? ''}
                onChange={(e) => setNoteDrafts((p) => ({ ...p, [a.id]: e.target.value }))}
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {(['CONFIRMED', 'COMPLETED', 'CANCELLED'] as AppointmentStatus[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  disabled={savingId === a.id}
                  onClick={() => void applyUpdate(a.id, st)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 font-semibold text-white hover:border-amber-500 disabled:opacity-50"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 text-amber-400" /> {st}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
