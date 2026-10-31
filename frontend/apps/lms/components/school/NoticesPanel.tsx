'use client';

import React, { useEffect, useState } from 'react';
import { Megaphone } from 'lucide-react';
import { schoolAPI } from '@/lib/api-school';

const inputCls =
  'w-full py-2 px-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-amber-500/40';

/** सूचना-पट्ट (Notices/Announcements) panel */
export function NoticesPanel({ isManager }: { isManager: boolean }) {
  const [notices, setNotices] = useState<any[]>([]);
  const [form, setForm] = useState({ title: '', content: '', priority: 'NORMAL' });
  const [message, setMessage] = useState<string | null>(null);

  const load = async () => {
    const res = await schoolAPI.getAnnouncements();
    if (res.success) setNotices(res.data);
  };

  useEffect(() => {
    load();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.content.trim()) return;
    const res = await schoolAPI.createAnnouncement({
      title: form.title.trim(),
      content: form.content.trim(),
      priority: form.priority,
    });
    setMessage(res.success ? 'सूचना प्रकाशित हो गई।' : res.message || 'विफल।');
    if (res.success) {
      setForm({ title: '', content: '', priority: 'NORMAL' });
      await load();
    }
  };

  return (
    <div className="space-y-4">
      {message && <div className="px-4 py-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-200 text-xs">{message}</div>}

      {isManager && (
        <form onSubmit={handleSubmit} className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-3">
          <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required placeholder="सूचना का शीर्षक *" className={inputCls} />
          <textarea value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} required rows={3} placeholder="सूचना की सामग्री *" className={`${inputCls} resize-none`} />
          <div className="flex items-center justify-between">
            <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className={`${inputCls} max-w-[160px]`}>
              <option value="NORMAL">सामान्य</option>
              <option value="HIGH">उच्च</option>
              <option value="URGENT">अत्यावश्यक</option>
            </select>
            <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition cursor-pointer">
              प्रकाशित करें
            </button>
          </div>
        </form>
      )}

      <div className="space-y-2">
        {notices.length === 0 ? (
          <div className="p-6 text-center text-slate-500 text-xs border border-dashed border-slate-800 rounded-2xl">अभी कोई सूचना नहीं।</div>
        ) : (
          notices.map((n: any) => (
            <div key={n.announcement_id || n.id} className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 text-xs space-y-1.5">
              <div className="flex items-center justify-between">
                <h4 className="font-semibold text-slate-100 flex items-center gap-1.5">
                  <Megaphone className="w-3.5 h-3.5 text-emerald-400" /> {n.title}
                </h4>
                {n.priority !== 'NORMAL' && (
                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${n.priority === 'URGENT' ? 'bg-rose-500/20 text-rose-300' : 'bg-amber-500/20 text-amber-300'}`}>
                    {n.priority}
                  </span>
                )}
              </div>
              <p className="text-slate-300 leading-relaxed">{n.content}</p>
              <p className="text-[10px] text-slate-500 font-mono">
                {n.author_name || 'प्रशासन'} • {new Date(n.published_at || n.created_at).toLocaleString('hi-IN')}
              </p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}