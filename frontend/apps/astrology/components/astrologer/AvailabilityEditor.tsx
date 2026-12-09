'use client';

import { useEffect, useState } from 'react';
import { Plus, Trash2, Save } from 'lucide-react';
import { fetchMyAstrologerSlots, saveMyAstrologerSlots, type WeeklyWindow } from '@/lib/astrologers';

const WEEKDAYS = ['रविवार', 'सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार'];

const inputCls =
  'w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-amber-500';

function trimTime(value: string): string {
  return String(value || '').slice(0, 5);
}

export default function AvailabilityEditor() {
  const [windows, setWindows] = useState<WeeklyWindow[]>([
    { weekday: 1, startTime: '10:00', endTime: '18:00', slotMinutes: 30 },
  ]);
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

  const addWindow = () => {
    setWindows((prev) => [
      ...prev,
      { weekday: 1, startTime: '10:00', endTime: '18:00', slotMinutes: 30 },
    ]);
  };

  const removeWindow = (index: number) => {
    setWindows((prev) => prev.filter((_, i) => i !== index));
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
    <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/40 p-5">
      <div>
        <h2 className="text-lg font-bold text-white">साप्ताहिक उपलब्धता</h2>
        <p className="mt-1 text-xs text-slate-400">
          हर दिन के लिए समय-खंड दें। यजमान इन्हीं खंडों के भीतर उपलब्ध स्लॉट चुन सकेंगे।
        </p>
      </div>

      {loading ? (
        <p className="text-xs text-slate-400">लोड हो रहा है…</p>
      ) : (
        <div className="space-y-2">
          {windows.length === 0 && (
            <p className="text-xs text-slate-400">कोई समय-खंड नहीं है। नीचे से जोड़ें।</p>
          )}
          {windows.map((window, index) => (
            <div
              key={`${window.weekday}-${index}`}
              className="grid grid-cols-2 gap-2 rounded-xl border border-slate-800 bg-slate-950/50 p-3 sm:grid-cols-5"
            >
              <label className="block">
                <span className="mb-1 block text-[10px] text-slate-400">दिन</span>
                <select
                  className={inputCls}
                  value={window.weekday}
                  onChange={(e) => update(index, { weekday: Number(e.target.value) })}
                >
                  {WEEKDAYS.map((day, value) => (
                    <option key={day} value={value}>{day}</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-[10px] text-slate-400">से</span>
                <input
                  type="time"
                  className={inputCls}
                  value={window.startTime}
                  onChange={(e) => update(index, { startTime: e.target.value })}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[10px] text-slate-400">तक</span>
                <input
                  type="time"
                  className={inputCls}
                  value={window.endTime}
                  onChange={(e) => update(index, { endTime: e.target.value })}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[10px] text-slate-400">स्लॉट (मिनट)</span>
                <input
                  type="number"
                  min={10}
                  max={120}
                  className={inputCls}
                  value={window.slotMinutes}
                  onChange={(e) => update(index, { slotMinutes: Number(e.target.value) })}
                />
              </label>
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={() => removeWindow(index)}
                  className="w-full rounded-lg border border-slate-700 p-2 text-red-300 hover:border-red-500"
                  aria-label="समय-खंड हटाएँ"
                >
                  <Trash2 className="mx-auto h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {error && <p className="text-xs text-red-400">{error}</p>}
      {notice && <p className="text-xs text-emerald-300">{notice}</p>}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={addWindow}
          className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/10"
        >
          <Plus className="h-3.5 w-3.5" /> समय-खंड जोड़ें
        </button>
        <button
          type="button"
          onClick={() => void save()}
          disabled={saving}
          className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-4 py-1.5 text-xs font-bold text-black hover:bg-amber-400 disabled:opacity-50"
        >
          <Save className="h-3.5 w-3.5" /> {saving ? 'सहेजा जा रहा है…' : 'उपलब्धता सहेजें'}
        </button>
      </div>
    </div>
  );
}
