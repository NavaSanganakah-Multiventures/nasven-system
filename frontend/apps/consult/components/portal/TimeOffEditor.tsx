'use client';

import { useEffect, useState } from 'react';
import { CalendarOff, Plus, Trash2, Save } from 'lucide-react';
import { fetchMyAstrologerTimeOff, saveMyAstrologerTimeOff, type TimeOffEntry } from '@/lib/portal';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export default function TimeOffEditor() {
  const [entries, setEntries] = useState<TimeOffEntry[]>([]);
  const [newDate, setNewDate] = useState('');
  const [newReason, setNewReason] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    fetchMyAstrologerTimeOff().then((res) => {
      if (!active) return;
      setLoading(false);
      if (res.success && res.data?.timeOff) {
        setEntries(res.data.timeOff.map((row) => ({ offDate: row.off_date, reason: row.reason })));
      } else if (!res.success) {
        setError(res.error?.message || 'छुट्टियों की सूची लोड नहीं हो सकी।');
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const addEntry = () => {
    setError('');
    setNotice('');
    if (!DATE_RE.test(newDate)) {
      setError('कृपया तारीख चुनें।');
      return;
    }
    if (entries.some((entry) => entry.offDate === newDate)) {
      setError('यह तारीख पहले से सूची में है।');
      return;
    }
    setEntries((prev) =>
      [...prev, { offDate: newDate, reason: newReason.trim() || null }].sort((a, b) =>
        a.offDate.localeCompare(b.offDate)
      )
    );
    setNewDate('');
    setNewReason('');
  };

  const save = async () => {
    setSaving(true);
    setError('');
    setNotice('');
    const res = await saveMyAstrologerTimeOff(entries);
    setSaving(false);
    if (res.success && res.data?.timeOff) {
      setEntries(res.data.timeOff.map((row) => ({ offDate: row.off_date, reason: row.reason })));
      setNotice('छुट्टियाँ सहेज दी गईं। इन तारीखों पर कोई नया स्लॉट बुक नहीं होगा।');
    } else {
      setError(res.error?.message || 'छुट्टियाँ सहेजी नहीं जा सकीं।');
    }
  };

  return (
    <div className="trust-card space-y-4 p-5">
      <div>
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <CalendarOff className="h-5 w-5 text-[var(--accent)]" /> तिथि-वार छुट्टियाँ
        </h2>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          त्योहार, यात्रा या आराम के दिन यहाँ जोड़ें — इन तारीखों पर आपका कोई स्लॉट बुक नहीं होगा।
        </p>
      </div>

      {loading ? (
        <p className="text-xs text-[var(--text-muted)]">लोड हो रहा है…</p>
      ) : (
        <>
          {entries.length === 0 && (
            <p className="text-xs text-[var(--text-muted)]">अभी कोई छुट्टी दर्ज नहीं है।</p>
          )}
          <div className="space-y-2">
            {entries.map((entry) => (
              <div
                key={entry.offDate}
                className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-warm)] px-3 py-2 text-xs"
              >
                <div>
                  <p className="font-bold">{entry.offDate}</p>
                  {entry.reason && <p className="text-[var(--text-muted)]">{entry.reason}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => setEntries((prev) => prev.filter((e) => e.offDate !== entry.offDate))}
                  className="rounded-lg border border-[var(--border)] p-1.5 text-red-500 hover:border-red-400"
                  aria-label={`${entry.offDate} हटाएँ`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <label className="block">
              <span className="mb-1 block text-[11px] text-[var(--text-muted)]">तारीख</span>
              <input
                type="date"
                className="input-field"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[11px] text-[var(--text-muted)]">कारण (वैकल्पिक)</span>
              <input
                className="input-field"
                value={newReason}
                onChange={(e) => setNewReason(e.target.value)}
                maxLength={200}
                placeholder="जैसे: दीपावली"
              />
            </label>
            <div className="flex items-end">
              <button type="button" onClick={addEntry} className="btn-outline w-full text-xs">
                <Plus className="mr-1 inline h-3.5 w-3.5" /> सूची में जोड़ें
              </button>
            </div>
          </div>
        </>
      )}

      {error && <p className="text-xs text-red-600">{error}</p>}
      {notice && <p className="text-xs text-[var(--success)]">{notice}</p>}

      <button type="button" onClick={() => void save()} disabled={saving || loading} className="btn-primary text-xs">
        <Save className="mr-1 inline h-3.5 w-3.5" /> {saving ? 'सहेजा जा रहा है…' : 'छुट्टियाँ सहेजें'}
      </button>
    </div>
  );
}
