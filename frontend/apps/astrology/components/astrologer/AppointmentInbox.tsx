'use client';

import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, CheckCircle2, XCircle, Award } from 'lucide-react';
import {
  listMyAstrologerAppointments,
  updateMyAstrologerAppointment,
} from '@/lib/astrologers';
import type { AppointmentRecord, AppointmentStatus } from '@/lib/consultations';

const FILTERS: Array<'ALL' | AppointmentStatus> = ['ALL', 'PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED'];

const ACTIONS: Array<{ status: 'CONFIRMED' | 'COMPLETED' | 'CANCELLED'; label: string; icon: typeof CheckCircle2 }> = [
  { status: 'CONFIRMED', label: 'स्वीकार करें', icon: CheckCircle2 },
  { status: 'COMPLETED', label: 'पूर्ण करें', icon: Award },
  { status: 'CANCELLED', label: 'रद्द करें', icon: XCircle },
];

export default function AppointmentInbox() {
  const [filter, setFilter] = useState<'ALL' | AppointmentStatus>('ALL');
  const [items, setItems] = useState<AppointmentRecord[]>([]);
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
    let active = true;
    listMyAstrologerAppointments(filter).then((res) => {
      if (!active) return;
      setLoading(false);
      if (res.success && res.data?.appointments) {
        setItems(res.data.appointments);
        setError('');
      } else {
        setError(res.error?.message || 'अपॉइंटमेंट सूची लोड नहीं हो सकी।');
      }
    });
    return () => {
      active = false;
    };
  }, [filter]);

  const update = async (id: string, status: 'CONFIRMED' | 'COMPLETED' | 'CANCELLED') => {
    setSavingId(id);
    const res = await updateMyAstrologerAppointment(id, status);
    setSavingId(null);
    if (res.success && res.data?.appointment) {
      setItems((prev) => prev.map((row) => (row.id === id ? res.data!.appointment : row)));
    } else {
      setError(res.error?.message || 'अपॉइंटमेंट अपडेट नहीं हो सका।');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-white">मेरे अपॉइंटमेंट</h2>
        <button
          type="button"
          onClick={() => void load(filter)}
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
              filter === status ? 'bg-amber-500 text-black' : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
          >
            {status}
          </button>
        ))}
      </div>

      {error && (
        <p className="rounded-lg border border-red-500/30 bg-red-950/20 p-3 text-xs text-red-300">{error}</p>
      )}
      {loading && <p className="text-sm text-slate-400">लोड हो रहा है…</p>}
      {!loading && items.length === 0 && !error && (
        <p className="text-sm text-slate-400">इस श्रेणी में कोई अपॉइंटमेंट नहीं है।</p>
      )}

      <div className="space-y-3">
        {items.map((appointment) => (
          <div
            key={appointment.id}
            className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 space-y-3 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
              <div>
                <span className="font-mono font-bold text-amber-300">{appointment.token}</span>{' '}
                <span className="ml-2 text-sm font-semibold text-white">{appointment.client_name}</span>
                <span className="ml-2 text-slate-400">
                  ({appointment.phone}
                  {appointment.email ? ` • ${appointment.email}` : ''})
                </span>
              </div>
              <span className="rounded-full bg-slate-800 px-2.5 py-0.5 font-semibold text-white">
                {appointment.status} • {appointment.payment_status}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2 text-slate-300 md:grid-cols-3">
              <div><strong>विषय:</strong> {appointment.astrologer_service_title || appointment.topic}</div>
              <div><strong>समय:</strong> {appointment.preferred_date} • {appointment.preferred_slot} ({appointment.consultation_mode})</div>
              <div><strong>जन्म:</strong> {appointment.birth_date || '-'} {appointment.birth_time || ''} ({appointment.birth_place || '-'})</div>
            </div>

            {appointment.notes && (
              <p className="rounded bg-slate-950/60 p-2 text-slate-400">प्रश्न: {appointment.notes}</p>
            )}
            {appointment.meeting_link && (
              <p className="text-slate-400">
                लिंक:{' '}
                <a href={appointment.meeting_link} target="_blank" rel="noreferrer" className="text-amber-300 underline">
                  {appointment.meeting_link}
                </a>
              </p>
            )}

            <div className="flex flex-wrap gap-2">
              {ACTIONS.map(({ status, label, icon: Icon }) => (
                <button
                  key={status}
                  type="button"
                  disabled={savingId === appointment.id || appointment.status === status}
                  onClick={() => void update(appointment.id, status)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 font-semibold text-white hover:border-amber-500 disabled:opacity-50"
                >
                  <Icon className="h-3.5 w-3.5 text-amber-400" /> {label}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
