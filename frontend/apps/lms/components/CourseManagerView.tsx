'use client';

import React, { useEffect, useState } from 'react';
import { Plus, Trash2, BookOpen, ShieldCheck, Loader2 } from 'lucide-react';
import { lmsAPI } from '@/lib/api';
import { categoryLabel, CATEGORY_LABELS } from '@/lib/api-mappers';

interface CourseManagerViewProps {
  onChanged: () => void;
}

interface CourseRow {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  category: string;
  is_published: boolean;
  price: number;
}

const CATEGORY_OPTIONS = Object.keys(CATEGORY_LABELS);

/** व्यवस्थापक दृश्य — पाठ्यक्रम निर्माण, सूची और हटाना (POST/DELETE /lms/courses) */
export function CourseManagerView({ onChanged }: CourseManagerViewProps) {
  const [courses, setCourses] = useState<CourseRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('vedic_science');
  const [instructor, setInstructor] = useState('');
  const [price, setPrice] = useState('0');
  const [estimatedHours, setEstimatedHours] = useState('20');

  const load = async () => {
    const res = await lmsAPI.getCourses();
    if (res.success && Array.isArray(res.data)) {
      setCourses(res.data.map((c: any) => ({ ...c, id: c.id || c.course_id })));
    }
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    const res = await lmsAPI.createCourse({
      title: title.trim(),
      subtitle: subtitle.trim() || null,
      description: description.trim() || null,
      category,
      instructorName: instructor.trim() || undefined,
      price: Number(price) || 0,
      estimatedHours: Number(estimatedHours) || 0,
      isPublished: true,
      visibility: 'PUBLIC',
      language: 'hi',
    });
    setBusy(false);
    if (res.success) {
      setMessage(`पाठ्यक्रम "${title}" सफलतापूर्वक प्रकाशित हुआ।`);
      setTitle('');
      setSubtitle('');
      setDescription('');
      setInstructor('');
      await load();
      onChanged();
    } else if ((res.message || '').includes('सीमा पूर्ण')) {
      setMessage(`${res.message} अपग्रेड हेतु: /plans पर जाएँ।`);
    } else {
      setMessage(res.message || 'पाठ्यक्रम निर्माण विफल।');
    }
  };

  const handleDelete = async (courseId: string, courseTitle: string) => {
    if (!window.confirm(`क्या आप "${courseTitle}" पाठ्यक्रम हटाना चाहते हैं?`)) return;
    setBusy(true);
    const res = await lmsAPI.deleteCourse(courseId);
    setBusy(false);
    setMessage(res.success ? 'पाठ्यक्रम हटा दिया गया।' : res.message || 'हटाने में त्रुटि।');
    await load();
    onChanged();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <span className="px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 text-[11px] font-mono inline-flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5" /> व्यवस्थापक: पाठ्यक्रम प्रबंधन
        </span>
      </div>

      {message && (
        <div className="px-4 py-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs">{message}</div>
      )}

      {/* Create form */}
      <form onSubmit={handleCreate} className="grid grid-cols-1 md:grid-cols-2 gap-4 p-6 rounded-2xl bg-slate-900/60 border border-slate-800">
        <div className="md:col-span-2">
          <h2 className="text-lg font-bold text-slate-100 font-serif flex items-center gap-2">
            <Plus className="w-4 h-4 text-amber-400" /> नया पाठ्यक्रम प्रकाशित करें
          </h2>
        </div>
        <Field label="शीर्षक (Title) *">
          <input value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="उदा. सूर्य सिद्धान्त: वैदिक खगोल शास्त्र" className={inputCls} />
        </Field>
        <Field label="उपशीर्षक">
          <input value={subtitle} onChange={(e) => setSubtitle(e.target.value)} placeholder="उदा. अयनांश, भचक्र एवं ग्रहगणित" className={inputCls} />
        </Field>
        <Field label="श्रेणी">
          <select value={category} onChange={(e) => setCategory(e.target.value)} className={inputCls}>
            {CATEGORY_OPTIONS.map((c) => (
              <option key={c} value={c}>
                {categoryLabel(c)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="आचार्य (वैकल्पिक)">
          <input value={instructor} onChange={(e) => setInstructor(e.target.value)} placeholder="उदा. आचार्य पं. धीरेन्द्र त्रिपाठी" className={inputCls} />
        </Field>
        <Field label="मूल्य (₹, 0 = निःशुल्क)">
          <input type="number" min="0" value={price} onChange={(e) => setPrice(e.target.value)} className={inputCls} />
        </Field>
        <Field label="अनुमानित घंटे">
          <input type="number" min="0" value={estimatedHours} onChange={(e) => setEstimatedHours(e.target.value)} className={inputCls} />
        </Field>
        <div className="md:col-span-2">
          <Field label="विवरण">
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} placeholder="पाठ्यक्रम का परिचय — क्या सीखेंगे, किसके लिए है..." className={inputCls} />
          </Field>
        </div>
        <div className="md:col-span-2">
          <button
            type="submit"
            disabled={busy}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 text-slate-950 font-bold text-xs inline-flex items-center gap-2 transition cursor-pointer disabled:opacity-50"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            पाठ्यक्रम प्रकाशित करें
          </button>
        </div>
      </form>

      {/* Course list */}
      <div className="p-6 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-3">
        <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-amber-400" /> सभी पाठ्यक्रम ({courses.length})
        </h3>
        {loading ? (
          <div className="py-6 flex justify-center">
            <div className="w-6 h-6 border-4 border-amber-500/30 border-t-amber-500 rounded-full animate-spin"></div>
          </div>
        ) : courses.length === 0 ? (
          <div className="py-6 text-center text-slate-500 text-xs">कोई पाठ्यक्रम नहीं — ऊपर से पहला पाठ्यक्रम बनाएँ।</div>
        ) : (
          courses.map((c) => (
            <div key={c.id} className="flex items-center justify-between p-4 rounded-xl bg-slate-950/60 border border-slate-800 text-xs">
              <div className="space-y-1">
                <p className="font-semibold text-slate-100">{c.title}</p>
                <p className="text-slate-500">
                  {categoryLabel(c.category)} • {c.is_published ? 'प्रकाशित' : 'अप्रकाशित'} • ₹{c.price || 0}
                </p>
              </div>
              <button
                onClick={() => handleDelete(c.id, c.title)}
                disabled={busy}
                className="p-2 rounded-lg bg-slate-800 hover:bg-rose-950/40 text-slate-400 hover:text-rose-400 transition cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

const inputCls =
  'w-full py-2 px-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-amber-500/40';

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-xs font-medium text-slate-300 mb-1">{label}</label>
      {children}
    </div>
  );
}