'use client';

import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, CheckCircle2, XCircle, Award } from 'lucide-react';
import {
  listMyAstrologerAppointments,
  updateMyAstrologerAppointment,
  type AppointmentStatus,
  type PortalAppointment,
} from '@/lib/portal';
import { CallJoin } from '@/components/CallJoin';

// Only render https meeting links (URL set by the astrologer). Prevents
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

const FILTERS: Array<'ALL' | AppointmentStatus> = ['ALL', 'PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED'];

const ALLOWED_NEXT: Record<AppointmentStatus, Array<'CONFIRMED' | 'COMPLETED' | 'CANCELLED'>> = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
};

const ACTIONS: Array<{ status: 'CONFIRMED' | 'COMPLETED' | 'CANCELLED'; label: string; icon: typeof CheckCircle2 }> = [
  { status: 'CONFIRMED', label: 'स्वीकार करें', icon: CheckCircle2 },
  { status: 'COMPLETED', label: 'पूर्ण करें', icon: Award },
  { status: 'CANCELLED', label: 'रद्द करें', icon: XCircle },
];

export default function AppointmentInbox() {
  const [filter, setFilter] = useState<'ALL' | AppointmentStatus>('ALL');
  const [items, setItems] = useState<PortalAppointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async (statusFilter: 'ALL' | AppointmentStatus) => {
    setLoading(true);
    const res = await listMyAstrologerAppointments(statusFilter);
    setLoading(false);
    if (res.success && res.data?.appointments) {
      setItems(res.data.appointments);
      setError('');
    } else {
      setError(res.error?.message || 'अपॉइंटमेंट सूची लोड नहीं हो सकी।');
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(filter), 0);
    return () => window.clearTimeout(timer);
  }, [filter, load]);

  const update = async (id: string, status: 'CONFIRMED' | 'COMPLETED' | 'CANCELLED') => {
    setSavingId(id);
    const res = await updateMyAstrologerAppointment(id, status);
    setSavingId(null);
    if (res.success && res.data?.appointment) {
      const updated = res.data.appointment;
      setItems((prev) => prev.map((row) => (row.id === id ? updated : row)));
    } else {
      setError(res.error?.message || 'अपॉइंटमेंट अपडेट नहीं हो पाया।');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">मेरे अपॉइंटमेंट</h2>
        <button type="button" onClick={() => void load(filter)} className="btn-outline text-xs">
          <RefreshCw className="mr-1 inline h-3.5 w-3.5" /> रीफ्रेश
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setFilter(status)}
            className={`chip ${filter === status ? 'chip-active' : ''}`}
          >
            {status}
          </button>
        ))}
      </div>

      {error && (
        <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</p>
      )}
      {loading && <p className="text-sm text-[var(--text-muted)]">लोड हो रहा है…</p>}
      {!loading && items.length === 0 && !error && (
        <div className="trust-card p-8 text-center text-sm text-[var(--text-muted)]">
          इस श्रेणी में कोई अपॉइंटमेंट नहीं है।
        </div>
      )}

      <div className="space-y-3">
        {items.map((appointment) => (
          <div key={appointment.id} className="trust-card space-y-3 p-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-2">
              <div>
                <span className="font-mono font-bold text-[var(--accent)]">{appointment.token}</span>{' '}
                <span className="ml-2 text-sm font-bold">{appointment.client_name}</span>
                <span className="ml-2 text-[var(--text-muted)]">
                  ({appointment.phone}
                  {appointment.email ? ` • ${appointment.email}` : ''})
                </span>
              </div>
              <span className="rounded-full bg-[var(--accent-light)] px-2.5 py-0.5 font-bold text-[var(--accent-hover)]">
                {appointment.status} • {appointment.payment_status}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
              <div><strong>विषय:</strong> {appointment.astrologer_service_title || appointment.topic || '-'}</div>
              <div><strong>समय:</strong> {appointment.preferred_date} • {appointment.preferred_slot} ({appointment.consultation_mode})</div>
              <div><strong>जन्म:</strong> {appointment.birth_date || '-'} {appointment.birth_time || ''} ({appointment.birth_place || '-'})</div>
            </div>

            {appointment.notes && (
              <p className="rounded-lg bg-[var(--surface-warm)] p-2 text-[var(--text-muted)]">प्रश्न: {appointment.notes}</p>
            )}
            {safeMeetingLink(appointment.meeting_link) && (
              <p className="text-[var(--text-muted)]">
                लिंक:{' '}
                <a href={safeMeetingLink(appointment.meeting_link) ?? undefined} target="_blank" rel="noreferrer" className="font-semibold text-[var(--accent)] underline">
                  मीटिंग खोलें
                </a>
              </p>
            )}

            <div className="flex flex-wrap gap-2">
              {ACTIONS.map(({ status, label, icon: Icon }) => (
                <button
                  key={status}
                  type="button"
                  disabled={savingId === appointment.id || !ALLOWED_NEXT[appointment.status]?.includes(status)}
                  onClick={() => void update(appointment.id, status)}
                  className="btn-outline text-[11px] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Icon className="mr-1 inline h-3 w-3" /> {label}
                </button>
              ))}
            </div>

            <CallJoin appointment={appointment} />
          </div>
        ))}
      </div>
    </div>
  );
}
