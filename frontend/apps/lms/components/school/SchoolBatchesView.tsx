'use client';

import React, { useEffect, useState } from 'react';
import { Plus, Users, Loader2, GraduationCap } from 'lucide-react';
import { schoolAPI } from '@/lib/api-school';

interface BatchRow {
  id: string;
  name: string;
  grade_level?: string;
  academic_year?: string;
  room_number?: string | null;
  class_teacher_name?: string | null;
  capacity?: number;
}

const inputCls =
  'w-full py-2 px-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-amber-500/40';

/** कक्षाएँ (Batches) — create/list + student enrollment */
export function SchoolBatchesView({ isManager }: { isManager: boolean }) {
  const [batches, setBatches] = useState<BatchRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [gradeLevel, setGradeLevel] = useState('');
  const [academicYear, setAcademicYear] = useState('2026-2027');
  const [roomNumber, setRoomNumber] = useState('');
  const [classTeacherName, setClassTeacherName] = useState('');
  const [capacity, setCapacity] = useState('40');

  // Student enrollment state
  const [enrollBatchId, setEnrollBatchId] = useState<string | null>(null);
  const [students, setStudents] = useState<any[]>([]);
  const [studentId, setStudentId] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [admissionNumber, setAdmissionNumber] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [guardianPhone, setGuardianPhone] = useState('');

  const load = async () => {
    const res = await schoolAPI.getBatches();
    if (res.success && Array.isArray(res.data)) setBatches(res.data);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !gradeLevel.trim()) return;
    setBusy(true);
    const res = await schoolAPI.createBatch({
      name: name.trim(),
      gradeLevel: gradeLevel.trim(),
      academicYear,
      roomNumber: roomNumber.trim() || undefined,
      classTeacherName: classTeacherName.trim() || undefined,
      capacity: Number(capacity) || 40,
    });
    setBusy(false);
    setMessage(res.success ? `कक्षा "${name.trim()}" बन गई।` : res.message || 'कक्षा निर्माण विफल।');
    if (res.success) {
      setName('');
      setGradeLevel('');
      setRoomNumber('');
      setClassTeacherName('');
      await load();
    }
  };

  const handleOpenEnroll = async (batchId: string) => {
    setEnrollBatchId(enrollBatchId === batchId ? null : batchId);
    if (enrollBatchId !== batchId) {
      setStudents([]);
      const res = await schoolAPI.getBatchStudents(batchId);
      if (res.success) setStudents(res.data);
    }
  };

  const handleEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enrollBatchId || !studentId.trim()) return;
    setBusy(true);
    const res = await schoolAPI.enrollStudent(enrollBatchId, {
      studentId: studentId.trim(),
      rollNumber: rollNumber.trim() || undefined,
      admissionNumber: admissionNumber.trim() || undefined,
      guardianName: guardianName.trim() || undefined,
      guardianPhone: guardianPhone.trim() || undefined,
    });
    setBusy(false);
    setMessage(res.success ? 'छात्र कक्षा में नामांकित हो गया।' : res.message || 'नामांकन विफल।');
    if (res.success) {
      setStudentId('');
      setRollNumber('');
      setAdmissionNumber('');
      setGuardianName('');
      setGuardianPhone('');
      const refreshed = await schoolAPI.getBatchStudents(enrollBatchId);
      if (refreshed.success) setStudents(refreshed.data);
    }
  };

  return (
    <div className="space-y-6">
      {message && (
        <div className="px-4 py-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs">{message}</div>
      )}

      {isManager && (
        <form onSubmit={handleCreate} className="grid grid-cols-1 md:grid-cols-3 gap-3 p-6 rounded-2xl bg-slate-900/60 border border-slate-800">
          <div className="md:col-span-3">
            <h2 className="text-lg font-bold text-slate-100 font-serif flex items-center gap-2">
              <Plus className="w-4 h-4 text-amber-400" /> नई कक्षा (Batch) बनाएँ
            </h2>
          </div>
          <Field label="कक्षा का नाम *">
            <input value={name} onChange={(e) => setName(e.target.value)} required placeholder="उदा. कक्षा 10-अ" className={inputCls} />
          </Field>
          <Field label="स्तर (Grade) *">
            <input value={gradeLevel} onChange={(e) => setGradeLevel(e.target.value)} required placeholder="उदा. 10" className={inputCls} />
          </Field>
          <Field label="शैक्षणिक वर्ष">
            <input value={academicYear} onChange={(e) => setAcademicYear(e.target.value)} className={inputCls} />
          </Field>
          <Field label="कक्ष">
            <input value={roomNumber} onChange={(e) => setRoomNumber(e.target.value)} className={inputCls} />
          </Field>
          <Field label="कक्षाध्यापक">
            <input value={classTeacherName} onChange={(e) => setClassTeacherName(e.target.value)} className={inputCls} />
          </Field>
          <Field label="क्षमता">
            <input type="number" min="1" value={capacity} onChange={(e) => setCapacity(e.target.value)} className={inputCls} />
          </Field>
          <div className="md:col-span-3">
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 text-slate-950 font-bold text-xs inline-flex items-center gap-2 transition cursor-pointer disabled:opacity-50"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              कक्षा बनाएँ
            </button>
          </div>
        </form>
      )}

      {/* Batches list */}
      <div className="p-6 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-3">
        <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
          <GraduationCap className="w-4 h-4 text-amber-400" /> कक्षाएँ ({batches.length})
        </h3>
        {loading ? (
          <div className="py-6 flex justify-center">
            <div className="w-6 h-6 border-4 border-amber-500/30 border-t-amber-500 rounded-full animate-spin"></div>
          </div>
        ) : batches.length === 0 ? (
          <div className="py-6 text-center text-slate-500 text-xs">कोई कक्षा नहीं — ऊपर से पहली कक्षा बनाएँ।</div>
        ) : (
          batches.map((b) => (
            <div key={b.id} className="rounded-xl bg-slate-950/60 border border-slate-800">
              <div className="flex items-center justify-between p-4 text-xs">
                <div className="space-y-1">
                  <p className="font-semibold text-slate-100">
                    {b.name}
                    <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 font-mono">
                      कक्षा {b.grade_level} • {b.academic_year}
                    </span>
                  </p>
                  <p className="text-slate-500">
                    {b.class_teacher_name ? `कक्षाध्यापक: ${b.class_teacher_name}` : 'कक्षाध्यापक नियुक्त नहीं'}
                    {b.room_number ? ` • कक्ष: ${b.room_number}` : ''}
                  </p>
                </div>
                <button
                  onClick={() => handleOpenEnroll(b.id)}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs inline-flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Users className="w-3.5 h-3.5" /> छात्र ({students.length || 'जोड़ें'})
                </button>
              </div>

              {enrollBatchId === b.id && (
                <div className="border-t border-slate-800 p-4 space-y-4">
                  <form onSubmit={handleEnroll} className="grid grid-cols-2 md:grid-cols-5 gap-2">
                    <input value={studentId} onChange={(e) => setStudentId(e.target.value)} required placeholder="Student ID (UUID)" className={`${inputCls} col-span-2`} />
                    <input value={rollNumber} onChange={(e) => setRollNumber(e.target.value)} placeholder="Roll No." className={inputCls} />
                    <input value={admissionNumber} onChange={(e) => setAdmissionNumber(e.target.value)} placeholder="Admission No." className={inputCls} />
                    <button type="submit" disabled={busy} className="py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs cursor-pointer disabled:opacity-50">
                      नामांकित करें
                    </button>
                    <input value={guardianName} onChange={(e) => setGuardianName(e.target.value)} placeholder="अभिभावक का नाम" className={inputCls} />
                    <input value={guardianPhone} onChange={(e) => setGuardianPhone(e.target.value)} placeholder="अभिभावक फ़ोन" className={inputCls} />
                  </form>
                  {students.length > 0 && (
                    <div className="space-y-1.5">
                      {students.map((s: any) => (
                        <div key={s.id || s.student_id} className="flex items-center justify-between text-xs px-3 py-2 rounded-lg bg-slate-900 border border-slate-800">
                          <span className="text-slate-200 font-medium">{s.full_name || s.email}</span>
                          <span className="text-[10px] text-slate-500 font-mono">
                            Roll: {s.roll_number || '—'} • {s.admission_number || '—'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-xs font-medium text-slate-300 mb-1">{label}</label>
      {children}
    </div>
  );
}