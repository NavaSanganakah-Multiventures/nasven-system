'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Calendar, RefreshCw, Star, Video, User } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { CallJoin } from '@/components/CallJoin';
import { listMyAppointments, submitReview, trackAppointment } from '@/lib/astrologers';
import type { Appointment } from '@/lib/types';

// meeting_link is set by the astrologer (lower-trust principal) — only
// render it as a clickable href when it is a clean https URL. Prevents
// javascript:/data: scheme execution in this origin (audit 2026-12-13).
function safeMeetingLink(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:' || u.username || u.password) return null;
    return u.href;
  } catch {
    return null;
  }
}

function formatInr(paise: number): string {
  const rupees = paise / 100;
  return rupees.toLocaleString('en-IN', {
    minimumFractionDigits: paise % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

export default function AppointmentsPage() {
  const { isLoggedIn, isAuthReady } = useAuth();
  const [items, setItems] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [trackToken, setTrackToken] = useState('');
  const [trackPhone, setTrackPhone] = useState('');
  const [tracked, setTracked] = useState<Appointment | null>(null);
  const [trackError, setTrackError] = useState('');

  // Review state (per appointment)
  const [reviewOpen, setReviewOpen] = useState<string | null>(null);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [sending, setSending] = useState(false);
  const [reviewDone, setReviewDone] = useState<Set<string>>(new Set());
  const [reviewError, setReviewError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const res = await listMyAppointments();
    setLoading(false);
    if (res.success && res.data?.appointments) {
      setItems(res.data.appointments);
    } else {
      setError(res.error?.message || 'अपॉइंटमेंट लोड नहीं हो सकीं।');
    }
  }, []);

  useEffect(() => {
    if (!isAuthReady) return;
    const timer = window.setTimeout(() => {
      if (isLoggedIn) void load();
      else setLoading(false);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [isAuthReady, isLoggedIn, load]);

  const track = async () => {
    setTrackError('');
    setTracked(null);
    if (!trackToken.trim()) return;
    const res = await trackAppointment(trackToken.trim(), trackPhone.trim() || undefined);
    if (res.success && res.data?.appointment) {
      setTracked(res.data.appointment);
    } else {
      setTrackError(res.error?.message || 'अपॉइंटमेंट नहीं मिली।');
    }
  };

  const sendReview = async (appointmentId: string) => {
    if (rating < 1) return;
    setSending(true);
    setReviewError('');
    const res = await submitReview(appointmentId, rating, comment.trim() || undefined);
    setSending(false);
    if (res.success) {
      setReviewDone((prev) => new Set([...prev, appointmentId]));
      setReviewOpen(null);
      setRating(0);
      setComment('');
    } else {
      setReviewError(res.error?.message || 'समीक्षा नहीं भेजी जा सकी।');
    }
  };

  const statusColor = (s: string) =>
    s === 'CONFIRMED' ? 'bg-green-100 text-green-800' :
    s === 'CANCELLED' ? 'bg-red-100 text-red-700' :
    'bg-amber-100 text-amber-800';

  const canReview = (a: Appointment) =>
    a.status === 'COMPLETED' && a.astrologer_id && !reviewDone.has(a.id);

  const renderCard = (a: Appointment, key: string) => (
    <div key={key} className="trust-card p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-base font-bold">{a.astrologer_name || a.service_title || 'परामर्श'}</p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {a.preferred_date} • {a.preferred_slot} ({a.consultation_mode})
          </p>
          {a.fee_paise > 0 && (
            <p className="text-xs text-[var(--text-muted)]">₹{formatInr(a.fee_paise)} ({a.payment_status})</p>
          )}
          <p className="mt-1 font-mono text-xs text-[var(--accent)]">{a.token}</p>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-bold ${statusColor(a.status)}`}>
          {a.status}
        </span>
      </div>

      {a.payment_status === 'PENDING' && a.fee_paise > 0 && a.status !== 'CANCELLED' && (
        <a
          href={`https://astrology.nasven.com/pay/${encodeURIComponent(a.token)}`}
          className="btn-primary mt-3 mr-2 inline-flex items-center gap-1 text-xs"
        >
          ₹{formatInr(a.fee_paise)} भुगतान करें
        </a>
      )}

      {safeMeetingLink(a.meeting_link) && (
        <a
          href={safeMeetingLink(a.meeting_link) ?? undefined}
          target="_blank"
          rel="noreferrer"
          className="btn-outline mt-3 inline-flex items-center gap-1 text-xs"
        >
          <Video className="h-3.5 w-3.5" /> मीटिंग लिंक खोलें
        </a>
      )}

      <CallJoin appointment={a} />

      {canReview(a) && (
        <div className="mt-4 border-t border-[var(--border)] pt-3">
          {reviewOpen !== a.id ? (
            <button
              type="button"
              onClick={() => {
                setReviewOpen(a.id);
                setRating(0);
                setComment('');
                setReviewError('');
              }}
              className="btn-outline text-xs"
            >
              <Star className="mr-1 inline h-3 w-3" /> समीक्षा दें
            </button>
          ) : (
            <div className="space-y-2">
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setRating(v)}
                    aria-label={`${v} स्टार रेटिंग दें`}
                    aria-pressed={v <= rating}
                  >
                    <Star className={`h-7 w-7 ${v <= rating ? 'star-filled' : 'star-empty'}`} aria-hidden="true" />
                  </button>
                ))}
              </div>
              <textarea
                className="input-field text-sm"
                aria-label="आपका अनुभव"
                placeholder="आपका अनुभव…"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                maxLength={1000}
              />
              {reviewError && <p className="text-xs text-red-600">{reviewError}</p>}
              <div className="flex gap-2">
                <button type="button" disabled={sending || rating < 1} onClick={() => void sendReview(a.id)} className="btn-primary text-xs">
                  {sending ? 'भेजा जा रहा…' : 'समीक्षा भेजें'}
                </button>
                <button type="button" onClick={() => setReviewOpen(null)} className="btn-outline text-xs">रद्द</button>
              </div>
            </div>
          )}
        </div>
      )}
      {reviewDone.has(a.id) && (
        <p className="mt-3 text-xs text-green-600">✓ समीक्षा सहेज ली गई — धन्यवाद!</p>
      )}
    </div>
  );

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="section-title">मेरे अपॉइंटमेंट</h1>
        {isLoggedIn && (
          <button type="button" onClick={() => void load()} className="btn-outline text-xs">
            <RefreshCw className="mr-1 inline h-3 w-3" /> रीफ्रेश
          </button>
        )}
      </div>

      {error && (
        <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>
      )}

      {isAuthReady && !isLoggedIn && (
        <div className="trust-card p-8 text-center">
          <User className="mx-auto h-10 w-10 text-[var(--text-muted)]" />
          <p className="mt-3 text-sm font-semibold">अपनी बुकिंग देखने के लिए लॉगिन करें</p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            NASVEN का एक ही खाता सब जगह काम करता है। बिना खाते की बुकिंग नीचे टोकन से खोजें।
          </p>
          <Link href="/login?next=/appointments" className="btn-primary mt-4 inline-block">
            लॉगिन करें
          </Link>
        </div>
      )}

      {loading && <p className="text-center text-sm text-[var(--text-muted)]">लोड हो रहा है…</p>}

      {isLoggedIn && !loading && items.length === 0 && !error && (
        <div className="trust-card p-8 text-center">
          <Calendar className="mx-auto h-10 w-10 text-[var(--text-muted)]" />
          <p className="mt-3 text-sm text-[var(--text-muted)]">अभी कोई अपॉइंटमेंट नहीं है।</p>
          <Link href="/" className="btn-primary mt-4 inline-block">ज्योतिषी खोजें</Link>
        </div>
      )}

      {items.length > 0 && (
        <div className="space-y-4">{items.map((a) => renderCard(a, `apt-${a.id}`))}</div>
      )}

      {/* Token tracker for guests */}
      <section className="rounded-2xl border border-[var(--border)] bg-surface p-6">
        <h2 className="text-lg font-bold">टोकन से खोजें (Guest)</h2>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          बुकिंग का token और फ़ोन के अंतिम 4 अंक डालकर अपॉइंटमेंट की स्थिति देखें।
        </p>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <input
            className="input-field flex-1"
            aria-label="बुकिंग टोकन"
            placeholder="Token (CONS-XXXX-…)"
            value={trackToken}
            onChange={(e) => setTrackToken(e.target.value)}
          />
          <input
            className="input-field w-32"
            aria-label="फ़ोन के अंतिम 4 अंक"
            placeholder="फ़ोन last 4"
            inputMode="numeric"
            maxLength={4}
            value={trackPhone}
            onChange={(e) => setTrackPhone(e.target.value.replace(/\D/g, ''))}
          />
          <button type="button" onClick={() => void track()} className="btn-primary shrink-0">खोजें</button>
        </div>
        {trackError && <p className="mt-3 text-xs text-red-600">{trackError}</p>}
        {tracked && renderCard(tracked, 'tracked')}
      </section>
    </main>
  );
}
