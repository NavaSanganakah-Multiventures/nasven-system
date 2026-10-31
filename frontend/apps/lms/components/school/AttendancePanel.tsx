'use client';

import React, { useEffect, useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { schoolAPI } from '@/lib/api-school';

const inputCls =
  'w-full py-2 px-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-amber-500/40';

/** उपस्थिति (Attendance) panel — daily marking + student's own history */
export function AttendancePanel({ isManager }: { isManager: boolean }) {
  const [batches, setBatches] = useState<any[]>([]);
  const [batchId, setBatchId] = useState('');
  const [students, setStudents] = useState<any[]>([]);
  const [marks, setMarks] = useState<Record<string, string>>({});
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [message, setMessage] = useState<string | null>(null);
  const [myHistory, setMyHistory] = useState<any>(null);

  useEffect(() => {
    schoolAPI.getBatches().then((r) => {
      if (r.success) setBatches(r.data);
    });
    schoolAPI.getMyAttendance().then((r) => {
      if (r.success) setMyHistory(r.data);
    });
  }, []);

  const loadStudents = async (id: string) => {
    setBatchId(id);
    const res = await schoolAPI.getBatchStudents(id);
    if (res.success) {
      setStudents(res.data);
      const init: Record<string, string> = {};
      res.data.forEach((s: any) => {
        init[String(s.student_id)] = 'PRESENT';
      });
      setMarks(init);
    }
  };

  const handleSubmit = async () => {
    if (!batchId) return;
    const records = students.map((s) => ({
      studentId: String(s.student_id),
      status: marks[String(s.student_id)] || 'PRESENT',
    }));
    const res = await schoolAPI.recordAttendance({ batchId, date, records });
    setMessage(res.success ? `उपस्थिति दर्ज हुई (${records.length} छात्र)।` : res.message || 'विफल।');
  };

  const statusBtn = (st: string, active: boolean) =>
    `px-2 py-1 rounded text-[10px] font-semibold transition cursor-pointer ${
      active
        ? st === 'PRESENT'
          ? 'bg-emerald-500 text-slate-950'
          : st === 'ABSENT'
          ? 'bg-rose-500 text-slate-950'
          : 'bg-amber-500 text-slate-950'
        : 'bg-slate-800 text-slate-400'
    }`;

  return (
    <div className="space-y-4">
      {message && (
        <div className="px-4 py-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-200 text-xs">{message}</div>
      )}

      {isManager && (
        <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-3">
          <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-emerald-400" /> आज की उपस्थिति दर्ज करें
          </h3>
          <div className="flex gap-2 flex-wrap">
            <select value={batchId} onChange={(e) => loadStudents(e.target.value)} className={`${inputCls} max-w-xs`}>
              <option value="">कक्षा चुनें...</option>
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={`${inputCls} max-w-[160px]`} />
          </div>
          {students.length > 0 && (
            <>
              <div className="space-y-1.5 max-h-64 overflow-y-auto">
                {students.map((s: any) => {
                  const sid = String(s.student_id);
                  return (
                    <div key={sid} className="flex items-center justify-between text-xs px-3 py-2 rounded-lg bg-slate-950/60 border border-slate-800">
                      <span className="text-slate-200">{s.full_name || s.email}</span>
                      <div className="flex gap-1">
                        {['PRESENT', 'ABSENT', 'LATE'].map((st) => (
                          <button key={st} onClick={() => setMarks((m) => ({ ...m, [sid]: st }))} className={statusBtn(st, marks[sid] === st)}>
                            {st === 'PRESENT' ? 'उपस्थित' : st === 'ABSENT' ? 'अनुपस्थित' : 'विलंब'}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
              <button onClick={handleSubmit} className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition cursor-pointer">
                उपस्थिति सहेजें
              </button>
            </>
          )}
        </div>
      )}

      {myHistory && (
        <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-2">
          <h3 className="text-sm font-bold text-slate-100">मेरी उपस्थिति</h3>
          <p className="text-xs text-slate-400">
            उपस्थिति प्रतिशत: <span className="text-emerald-400 font-bold">{myHistory.attendancePercentage}%</span> • कुल दिन: {myHistory.totalDays} • उपस्थित: {myHistory.presentDays}
          </p>
        </div>
      )}
    </div>
  );
}