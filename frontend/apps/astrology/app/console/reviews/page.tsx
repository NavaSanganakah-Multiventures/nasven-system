'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ShieldAlert, Star, RefreshCw, ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { fetchMe } from '@/lib/auth';
import {
  listAdminAstrologerReviews,
  listAdminAstrologers,
  updateAdminAstrologerReview,
  type AdminAstrologerReview,
  type Astrologer,
} from '@/lib/astrologers';

type PublishedFilter = 'ALL' | 'true' | 'false';

export default function ManageReviewsPage() {
  const { isLoggedIn, isAuthReady, isAuthChecking, isLoggingOut } = useAuth();
  const authSettled = isAuthReady && !isAuthChecking;
  const [reviews, setReviews] = useState<AdminAstrologerReview[]>([]);
  const [astrologers, setAstrologers] = useState<Astrologer[]>([]);
  const [astrologerId, setAstrologerId] = useState('');
  const [published, setPublished] = useState<PublishedFilter>('ALL');
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState('');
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
    listAdminAstrologers('ALL').then((res) => {
      if (active && res.success && res.data?.astrologers) setAstrologers(res.data.astrologers);
    });
    return () => {
      active = false;
    };
  }, [isSuperadmin]);

  useEffect(() => {
    if (!isSuperadmin) return;
    let active = true;
    listAdminAstrologerReviews({
      astrologerId: astrologerId || undefined,
      published: published === 'ALL' ? undefined : published === 'true',
    }).then((res) => {
      if (!active) return;
      setLoading(false);
      if (res.success && res.data?.reviews) {
        setReviews(res.data.reviews);
        setError('');
      } else {
        setError(res.error?.message || 'à¤¸à¤®à¥€à¤•à¥à¤·à¤¾à¤à¤ à¤²à¥‹à¤¡ à¤¨à¤¹à¥€à¤‚ à¤¹à¥‹ à¤¸à¤•à¥€à¤‚à¥¤');
      }
    });
    return () => {
      active = false;
    };
  }, [isSuperadmin, astrologerId, published, reloadKey]);

  const toggle = async (review: AdminAstrologerReview) => {
    setSavingId(review.id);
    const res = await updateAdminAstrologerReview(review.id, !review.is_published);
    setSavingId(null);
    if (res.success && res.data?.review) {
      setReviews((prev) => prev.map((row) => (row.id === review.id ? res.data!.review : row)));
    } else {
      setError(res.error?.message || 'à¤…à¤ªà¤¡à¥‡à¤Ÿ à¤µà¤¿à¤«à¤² à¤°à¤¹à¤¾à¥¤');
    }
  };

  if (isLoggingOut || !authSettled || (isLoggedIn && !gateChecked)) {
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
        <Link
          href={isLoggedIn ? '/console' : '/login?next=/console/reviews'}
          className="mt-5 inline-block rounded-lg bg-amber-500 px-5 py-2 text-sm font-semibold text-black"
        >
          {isLoggedIn ? 'à¤…à¤ªà¥‰à¤‡à¤‚à¤Ÿà¤®à¥‡à¤‚à¤Ÿ à¤ªà¥à¤°à¤¬à¤‚à¤§à¤¨' : 'à¤²à¥‰à¤—à¤¿à¤¨ à¤•à¤°à¥‡à¤‚'}
        </Link>
      </main>
    );
  }

  const inputCls =
    'rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100 outline-none focus:border-amber-500';

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/console" className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-amber-300">
            <ArrowLeft className="h-3.5 w-3.5" /> à¤…à¤ªà¥‰à¤‡à¤‚à¤Ÿà¤®à¥‡à¤‚à¤Ÿ à¤ªà¥à¤°à¤¬à¤‚à¤§à¤¨
          </Link>
          <h1 className="mt-1 text-2xl font-bold text-white">à¤¸à¤®à¥€à¤•à¥à¤·à¤¾ à¤ªà¥à¤°à¤¬à¤‚à¤§à¤¨ (Admin)</h1>
          <p className="text-xs text-slate-400">à¤¯à¤œà¤®à¤¾à¤¨à¥‹à¤‚ à¤•à¥€ à¤¸à¤®à¥€à¤•à¥à¤·à¤¾à¤à¤ à¤ªà¥à¤°à¤•à¤¾à¤¶à¤¿à¤¤/à¤›à¤¿à¤ªà¤¾à¤à¤à¥¤</p>
        </div>
        <button
          type="button"
          onClick={() => setReloadKey((n) => n + 1)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:text-white"
        >
          <RefreshCw className="h-3.5 w-3.5" /> à¤°à¥€à¤«à¥à¤°à¥‡à¤¶
        </button>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <label className="block">
          <span className="mb-1 block text-[11px] text-slate-400">à¤œà¥à¤¯à¥‹à¤¤à¤¿à¤·à¥€</span>
          <select className={inputCls} value={astrologerId} onChange={(e) => setAstrologerId(e.target.value)}>
            <option value="">à¤¸à¤­à¥€ à¤œà¥à¤¯à¥‹à¤¤à¤¿à¤·à¥€</option>
            {astrologers.map((astrologer) => (
              <option key={astrologer.id} value={astrologer.id}>{astrologer.display_name}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-[11px] text-slate-400">à¤¸à¥à¤¥à¤¿à¤¤à¤¿</span>
          <select className={inputCls} value={published} onChange={(e) => setPublished(e.target.value as PublishedFilter)}>
            <option value="ALL">à¤¸à¤­à¥€</option>
            <option value="true">à¤ªà¥à¤°à¤•à¤¾à¤¶à¤¿à¤¤</option>
            <option value="false">à¤›à¤¿à¤ªà¥€ à¤¹à¥à¤ˆ</option>
          </select>
        </label>
      </div>

      {error && <p className="rounded-lg border border-red-500/30 bg-red-950/20 p-3 text-xs text-red-300">{error}</p>}
      {loading && <p className="text-sm text-slate-400">à¤²à¥‹à¤¡ à¤¹à¥‹ à¤°à¤¹à¤¾ à¤¹à¥ˆâ€¦</p>}
      {!loading && reviews.length === 0 && !error && (
        <p className="text-sm text-slate-400">à¤‡à¤¸ à¤«à¤¼à¤¿à¤²à¥à¤Ÿà¤° à¤®à¥‡à¤‚ à¤•à¥‹à¤ˆ à¤¸à¤®à¥€à¤•à¥à¤·à¤¾ à¤¨à¤¹à¥€à¤‚ à¤¹à¥ˆà¥¤</p>
      )}

      <div className="space-y-3">
        {reviews.map((review) => (
          <div key={review.id} className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 space-y-2 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
              <div>
                <span className="text-sm font-semibold text-white">{review.astrologer_name}</span>
                <span className="ml-2 font-mono text-slate-400">{review.appointment_token}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-0.5">
                  {Array.from({ length: review.rating }).map((_, index) => (
                    <Star key={index} className="h-3.5 w-3.5 fill-amber-300 text-amber-300" />
                  ))}
                </span>
                <button
                  type="button"
                  disabled={savingId === review.id}
                  onClick={() => void toggle(review)}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-semibold disabled:opacity-50 ${
                    review.is_published
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                      : 'border-slate-600 bg-slate-800 text-slate-300'
                  }`}
                >
                  {review.is_published ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                  {review.is_published ? 'à¤ªà¥à¤°à¤•à¤¾à¤¶à¤¿à¤¤' : 'à¤›à¤¿à¤ªà¥€ à¤¹à¥à¤ˆ'}
                </button>
              </div>
            </div>
            {review.comment && <p className="text-slate-300">â€œ{review.comment}â€</p>}
            <p className="text-slate-500">
              {new Date(review.created_at).toLocaleString('en-IN')} â€¢{' '}
              {review.is_published ? 'à¤ªà¥à¤°à¥‹à¤«à¤¼à¤¾à¤‡à¤² à¤ªà¤° à¤¦à¤¿à¤–à¤¤à¥€ à¤¹à¥ˆ' : 'à¤ªà¥à¤°à¥‹à¤«à¤¼à¤¾à¤‡à¤² à¤ªà¤° à¤¨à¤¹à¥€à¤‚ à¤¦à¤¿à¤–à¤¤à¥€'}
            </p>
          </div>
        ))}
      </div>
    </main>
  );
}
