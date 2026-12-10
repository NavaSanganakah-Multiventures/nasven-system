'use client';

import { useEffect, useState } from 'react';
import { Plus, Trash2, Save } from 'lucide-react';
import { fetchMyAstrologerSlots, saveMyAstrologerSlots, type WeeklyWindow } from '@/lib/portal';

const WEEKDAYS = ['रविवार', 'सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार'];

function trimTime(value: string): string {
  return value.length > 5 ? value.slice(0, 5) : value;
}

const DEFAULT_WINDOW: WeeklyWindow = { weekday: 1, startTime: '10:00', endTime: '18:00', slotMinutes: 30 };

export default function AvailabilityEditor() {
  const [windows, setWindows] = useState<WeeklyWindow[]>([DEFAULT_WINDOW]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    fetchMyAstrologerSlots().then((res) => {
      if (!active) return;
      setLoading(false);
      if (res.success && res.data?.slots) {
        setWindows(
          res.data.slots.map((slot) => ({
            weekday: slot.weekday,
            startTime: trimTime(slot.startTime),
            endTime: trimTime(slot.endTime),
            slotMinutes: slot.slotMinutes,
          }))
        );
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const update = (index: number, patch: Partial<WeeklyWindow>) => {
    setWindows((prev) => prev.map((w, i) => (i === index ? { ...w, ...patch } : w)));
  };

  const save = async () => {
    setSaving(true);
    setError('');
    setNotice('');
    const res = await saveMyAstrologerSlots(windows);
    setSaving(false);
    if (res.success) {
      setNotice('साप्ताहिक उपलब्धता सहेज दी गई।');
    } else {
      setError(res.error?.message || 'उपलब्धता सहेजी नहीं जा सकी।');
    }
  };

  return (
    <div className="trust-card space-y-4 p-5">
      <div>
        <h2 className="text-lg font-bold">साप्ताहिक उपलब्धता</h2>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          हर दिन के लिए समय-खंड दें। यजमान इन्हीं खंडों के भीतर उपलब्ध स्लॉट चुन सकेंगे।
        </p>
      </div>

      {loading ? (
        <p className="text-xs text-[var(--text-muted)]">लोड हो रहा है…</p>
      ) : (
        <div className="space-y-2">
          {windows.length === 0 && (
            <p className="text-xs text-[var(--text-muted)]">कोई समय-खंड नहीं है। नीचे से जोड़ें।</p>
          )}
          {windows.map((window, index) => (
            <div
              key={`${window.weekday}-${index}`}
              className="grid grid-cols-2 gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-warm)] p-3 sm:grid-cols-5"
            >
              <label className="block">
                <span className="mb-1 block text-[10px] text-[var(--text-muted)]">दिन</span>
                <select
                  className="input-field"
                  value={window.weekday}
                  onChange={(e) => update(index, { weekday: Number(e.target.value) })}
                >
                  {WEEKDAYS.map((day, value) => (
                    <option key={day} value={value}>{day}</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-[10px] text-[var(--text-muted)]">से</span>
                <input
                  type="time"
                  className="input-field"
                  value={window.startTime}
                  onChange={(e) => update(index, { startTime: e.target.value })}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[10px] text-[var(--text-muted)]">तक</span>
                <input
                  type="time"
                  className="input-field"
                  value={window.endTime}
                  onChange={(e) => update(index, { endTime: e.target.value })}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[10px] text-[var(--text-muted)]">स्लॉट (मिनट)</span>
                <input
                  type="number"
                  min={10}
                  max={120}
                  className="input-field"
                  value={window.slotMinutes}
                  onChange={(e) => update(index, { slotMinutes: Number(e.target.value) })}
                />
              </label>
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={() => setWindows((prev) => prev.filter((_, i) => i !== index))}
                  className="w-full rounded-lg border border-[var(--border)] p-2 text-red-500 hover:border-red-400"
                  aria-label="समय-खंड हटाएँ"
                >
                  <Trash2 className="mx-auto h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {error && <p className="text-xs text-red-600">{error}</p>}
      {notice && <p className="text-xs text-[var(--success)]">{notice}</p>}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setWindows((prev) => [...prev, { ...DEFAULT_WINDOW }])}
          className="btn-outline text-xs"
        >
          <Plus className="mr-1 inline h-3.5 w-3.5" /> समय-खंड जोड़ें
        </button>
        <button type="button" onClick={() => void save()} disabled={saving} className="btn-primary text-xs">
          <Save className="mr-1 inline h-3.5 w-3.5" /> {saving ? 'सहेजा जा रहा है…' : 'उपलब्धता सहेजें'}
        </button>
      </div>
    </div>
  );
}
