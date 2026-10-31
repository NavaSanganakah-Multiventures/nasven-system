'use client';

import React, { useEffect, useState } from 'react';
import { Award } from 'lucide-react';
import { schoolAPI } from '@/lib/api-school';

const inputCls =
  'w-full py-2 px-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-amber-500/40';

/** अंक / रिपोर्ट कार्ड (Grades) panel */
export function GradesPanel({ isManager }: { isManager: boolean }) {
  const [batches, setBatches] = useState<any[]>([]);
  const [batchId, setBatchId] = useState('');
  const [students, setStudents] = useState<any[]>([]);
  const [form, setForm] = useState({
    studentId: '',
    examName: '',
    subjectName: '',
    marksObtained: '',
    maxMarks: '100',
    gradeLetter: '',
    teacherRemarks: '',
  });
  const [myGrades, setMyGrades] = useState<any>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    schoolAPI.getBatches().then((r) => {
      if (r.success) setBatches(r.data);
    });
    schoolAPI.getMyGrades().then((r) => {
      if (r.success) setMyGrades(r.data);
    });
  }, []);

  const loadStudents = async (id: string) => {
    setBatchId(id);
    const res = await schoolAPI.getBatchStudents(id);
    if (res.success) setStudents(res.data);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!batchId || !form.studentId.trim() || !form.examName.trim() || !form.subjectName.trim()) return;
    const res = await schoolAPI.recordGrade({
      batchId,
      studentId: form.studentId.trim(),
      examName: form.examName.trim(),
      subjectName: form.subjectName.trim(),
      marksObtained: Number(form.marksObtained),
      maxMarks: Number(form.maxMarks) || 100,
      gradeLetter: form.gradeLetter.trim() || undefined,
      teacherRemarks: form.teacherRemarks.trim() || undefined,
    });
    setMessage(res.success ? 'अंक दर्ज हो गए।' : res.message || 'विफल।');
    if (res.success) setForm({ ...form, studentId: '', marksObtained: '', gradeLetter: '', teacherRemarks: '' });
  };

  return (
    <div className="space-y-4">
      {message && <div className="px-4 py-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-200 text-xs">{message}</div>}

      {isManager && (
        <form onSubmit={handleSubmit} className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800 grid grid-cols-2 md:grid-cols-4 gap-2">
          <select value={batchId} onChange={(e) => loadStudents(e.target.value)} required className={inputCls}>
            <option value="">कक्षा *</option>
            {batches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
          <select value={form.studentId} onChange={(e) => setForm({ ...form, studentId: e.target.value })} required className={inputCls}>
            <option value="">छात्र *</option>
            {students.map((s: any) => (
              <option key={s.student_id} value={s.student_id}>
                {s.full_name || s.email}
              </option>
            ))}
          </select>
          <input value={form.examName} onChange={(e) => setForm({ ...form, examName: e.target.value })} required placeholder="परीक्षा *" className={inputCls} />
          <input value={form.subjectName} onChange={(e) => setForm({ ...form, subjectName: e.target.value })} required placeholder="विषय *" className={inputCls} />
          <input type="number" value={form.marksObtained} onChange={(e) => setForm({ ...form, marksObtained: e.target.value })} required placeholder="प्राप्तांक *" className={inputCls} />
          <input type="number" value={form.maxMarks} onChange={(e) => setForm({ ...form, maxMarks: e.target.value })} placeholder="पूर्णांक" className={inputCls} />
          <input value={form.teacherRemarks} onChange={(e) => setForm({ ...form, teacherRemarks: e.target.value })} placeholder="टिप्पणी" className={inputCls} />
          <button type="submit" className="py-2 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs cursor-pointer">
            अंक सहेजें
          </button>
        </form>
      )}

      {myGrades && myGrades.grades?.length > 0 && (
        <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-2">
          <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
            <Award className="w-4 h-4 text-amber-400" /> मेरा रिपोर्ट कार्ड
          </h3>
          {myGrades.grades.map((g: any) => (
            <div key={g.grade_id || g.id} className="flex items-center justify-between text-xs px-3 py-2 rounded-lg bg-slate-950/60 border border-slate-800">
              <span className="text-slate-200">
                {g.subject_name} — {g.exam_name} <span className="text-slate-500">({g.batch_name || ''})</span>
              </span>
              <span className="font-mono font-bold text-amber-400">
                {g.marks_obtained}/{g.max_marks} ({g.grade_letter})
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}