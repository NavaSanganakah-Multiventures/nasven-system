'use client';

import { useState, FormEvent } from 'react';
import { Search } from 'lucide-react';
import { trackConsultationBooking, type AppointmentRecord } from '@/lib/consultations';

const STATUS_BADGE: Record<string, string> = {
  PENDING: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
  CONFIRMED: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
  COMPLETED: 'bg-sky-500/20 text-sky-300 border-sky-500/30',
  CANCELLED: 'bg-red-500/20 text-red-300 border-red-500/30',
};

export default function ConsultTracker() {
  const [token, setToken] = useState('');
  const [phoneLast4, setPhoneLast4] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<AppointmentRecord | null>(null);

  const handleTrack = async (e: FormEvent) => {
    e.preventDefault();
    if (!token.trim()) return;
    setLoading(true);
    setError('');
    setResult(null);
    const res = await trackConsultationBooking(token.trim(), phoneLast4.trim() || undefined);
    setLoading(false);
    if (res.success && res.data?.appointment) {
      setResult(res.data.appointment);
    } else {
      setError(res.error?.message || 'अपॉइंटमेंट विवरण नहीं मिल सका।');
    }
  };

  const inputCls =
    'rounded-lg border border-slate-700 bg-slate-900/70 px-3 py-2 text-sm text-slate-100 outline-none focus:border-amber-500';

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6">
      <h2 className="mb-1 text-base font-bold text-white">अपॉइंटमेंट स्थिति जांचें (Track Appointment)</h2>
      <p className="mb-4 text-xs text-slate-400">
        अपनी बुकिंग का टोकन नंबर (जैसे CONS-2026-A1B2C3D4E5F6) और पंजीकृत फ़ोन के अंतिम 4 अंक दर्ज करें।
      </p>

      <form onSubmit={handleTrack} className="flex flex-col gap-3 sm:flex-row">
        <input
          className={`${inputCls} flex-1 font-mono`}
          value={token}
          onChange={(e) => setToken(e.target.value)}
          placeholder="CONS-2026-A1B2C3D4E5F6"
          required
        />
        <input
          className={`${inputCls} sm:w-44`}
          value={phoneLast4}
          onChange={(e) => setPhoneLast4(e.target.value)}
          placeholder="फ़ोन के अंतिम 4 अंक"
          maxLength={10}
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-sm font-semibold text-amber-300 hover:bg-amber-500/20 disabled:opacity-50"
        >
          <Search className="h-4 w-4" />
          {loading ? 'खोज रहे हैं…' : 'स्थिति देखें'}
        </button>
      </form>

      {error && <p className="mt-3 text-xs text-red-400">{error}</p>}

      {result && (
        <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-xs space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono font-bold text-white">{result.token}</span>
            <span className={`rounded-full border px-2.5 py-0.5 font-semibold ${STATUS_BADGE[result.status] || ''}`}>
              {result.status}
            </span>
          </div>
          <p className="text-slate-300">
            <strong>श्रेणी:</strong> {result.service_title || result.topic} •{' '}
            <strong>तिथि:</strong> {result.preferred_date} ({result.preferred_slot} IST)
          </p>
          <p className="text-slate-400">
            <strong>भुगतान स्थिति:</strong> {result.payment_status}
          </p>
          {result.meeting_link && /^https?:\/\//i.test(result.meeting_link) && (
            <p className="text-emerald-300">
              <strong>मीटिंग लिंक:</strong>{' '}
              <a href={result.meeting_link} target="_blank" rel="noreferrer" className="underline">
                {result.meeting_link}
              </a>
            </p>
          )}
          {result.admin_notes && (
            <p className="rounded bg-slate-900 p-2 text-slate-300">
              <strong>आचार्य/टीम नोट:</strong> {result.admin_notes}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
