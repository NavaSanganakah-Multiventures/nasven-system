'use client';

import React, { useEffect, useState } from 'react';
import { schoolAPI } from '@/lib/api-school';

const inputCls =
  'w-full py-2 px-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-amber-500/40';

const DAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];

/** समय-सारणी (Timetable) panel */
export function TimetablePanel({ isManager }: { isManager: boolean }) {
  const [batches, setBatches] = useState<any[]>([]);
  const [batchId, setBatchId] = useState('');
  const [slots, setSlots] = useState<any[]>([]);
  const [form, setForm] = useState({
    subjectName: '',
    dayOfWeek: 'MONDAY',
    periodNumber: '1',
    startTime: '09:00',
    endTime: '09:45',
    teacherName: '',
    roomNumber: '',
  });
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    schoolAPI.getBatches().then((r) => {
      if (r.success) setBatches(r.data);
    });
    schoolAPI.getTimetable().then((r) => {
      if (r.success) setSlots(r.data);
    });
  }, []);

  const loadSlots = async (id: string) => {
    setBatchId(id);
    const res = await schoolAPI.getTimetable(id);
    if (res.success) setSlots(res.data);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!batchId || !form.subjectName.trim()) return;
    const res = await schoolAPI.createTimetableSlot({
      batchId,
      subjectName: form.subjectName.trim(),
      dayOfWeek: form.dayOfWeek,
      periodNumber: Number(form.periodNumber),
      startTime: form.startTime,
      endTime: form.endTime,
      teacherName: form.teacherName.trim() || undefined,
      roomNumber: form.roomNumber.trim() || undefined,
    });
    setMessage(res.success ? 'कालांश जुड़ गया।' : res.message || 'विफल।');
    if (res.success) {
      setForm({ ...form, subjectName: '', teacherName: '', roomNumber: '' });
      await loadSlots(batchId);
    }
  };

  return (
    <div className="space-y-4">
      {message && <div className="px-4 py-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-200 text-xs">{message}</div>}

      {isManager && (
        <form onSubmit={handleCreate} className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800 grid grid-cols-2 md:grid-cols-4 gap-2">
          <select value={batchId} onChange={(e) => loadSlots(e.target.value)} required className={inputCls}>
            <option value="">कक्षा *</option>
            {batches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
          <input value={form.subjectName} onChange={(e) => setForm({ ...form, subjectName: e.target.value })} required placeholder="विषय *" className={inputCls} />
          <select value={form.dayOfWeek} onChange={(e) => setForm({ ...form, dayOfWeek: e.target.value })} className={inputCls}>
            {DAYS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          <input type="number" min="1" value={form.periodNumber} onChange={(e) => setForm({ ...form, periodNumber: e.target.value })} placeholder="कालांश" className={inputCls} />
          <input value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} placeholder="प्रारंभ" className={inputCls} />
          <input value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} placeholder="समाप्ति" className={inputCls} />
          <input value={form.teacherName} onChange={(e) => setForm({ ...form, teacherName: e.target.value })} placeholder="शिक्षक" className={inputCls} />
          <button type="submit" className="py-2 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs cursor-pointer">
            कालांश जोड़ें
          </button>
        </form>
      )}

      <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-2">
        <h3 className="text-sm font-bold text-slate-100">समय-सारणी ({slots.length})</h3>
        {slots.length === 0 ? (
          <div className="py-6 text-center text-slate-500 text-xs">अभी कोई कालांश नहीं।</div>
        ) : (
          slots.map((s: any) => (
            <div key={s.slot_id || s.id} className="flex items-center justify-between text-xs px-3 py-2 rounded-lg bg-slate-950/60 border border-slate-800">
              <span className="text-slate-200 font-medium">
                {s.subject_name} <span className="text-slate-500">({s.batch_name || ''})</span>
              </span>
              <span className="text-[10px] text-slate-500 font-mono">
                {s.day_of_week} • कालांश {s.period_number} • {s.start_time}-{s.end_time} {s.teacher_name ? `• ${s.teacher_name}` : ''}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}