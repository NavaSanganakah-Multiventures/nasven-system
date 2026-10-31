'use client';

import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Users, Loader2, ShieldCheck, KeyRound } from 'lucide-react';
import { memberAPI } from '@/lib/api-members';

interface MemberRow {
  id: string;
  email: string;
  fullName: string;
  role: string;
  joinedAt: string | null;
}

const ROLE_LABELS: Record<string, string> = {
  OWNER: 'स्वामी (Owner)',
  ADMIN: 'निदेशक (Admin/Director)',
  MANAGER: 'प्रबंधक (Manager)',
  STAFF: 'आचार्य/शिक्षक (Teacher)',
  STUDENT: 'साधक (Student)',
  MEMBER: 'सदस्य (Member)',
};

const CREATABLE_ROLES = ['ADMIN', 'MANAGER', 'STAFF', 'STUDENT'];

/** सदस्य प्रबंधन — OWNER/ADMIN/Manager ke liye teacher-director-staff accounts */
export function MemberManagementView() {
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState('STAFF');
  const [password, setPassword] = useState('');

  const load = async () => {
    const res = await memberAPI.getMembers();
    if (res.success && Array.isArray(res.data)) setMembers(res.data);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !fullName.trim() || password.length < 8) return;
    setBusy(true);
    const res = await memberAPI.createMember({
      email: email.trim(),
      fullName: fullName.trim(),
      role,
      password,
    });
    setBusy(false);
    if (res.success) {
      setMessage(`सदस्य "${fullName.trim()}" (${ROLE_LABELS[role]}) सफलतापूर्वक जुड़ गया। अब वे अपने email-password से login कर सकते हैं।`);
      setEmail('');
      setFullName('');
      setPassword('');
      await load();
    } else if ((res.message || '').includes('सीमा पूर्ण')) {
      setMessage(`${res.message} अपग्रेड हेतु: /plans पर जाएँ।`);
    } else {
      setMessage(res.message || 'सदस्य निर्माण विफल।');
    }
  };

  const handleDelete = async (userId: string, name: string) => {
    if (!window.confirm(`क्या आप "${name}" को इस संस्था से हटाना चाहते हैं?`)) return;
    setBusy(true);
    const res = await memberAPI.deleteMember(userId);
    setBusy(false);
    setMessage(res.success ? 'सदस्य हटा दिया गया।' : res.message || 'हटाने में त्रुटि।');
    await load();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <span className="px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 text-[11px] font-mono inline-flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5" /> व्यवस्थापक: सदस्य प्रबंधन
        </span>
      </div>

      {message && (
        <div className="px-4 py-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs">{message}</div>
      )}

      {/* Create member form */}
      <form onSubmit={handleCreate} className="grid grid-cols-1 md:grid-cols-2 gap-4 p-6 rounded-2xl bg-slate-900/60 border border-slate-800">
        <div className="md:col-span-2">
          <h2 className="text-lg font-bold text-slate-100 font-serif flex items-center gap-2">
            <Plus className="w-4 h-4 text-amber-400" /> नया सदस्य जोड़ें (Teacher/Director/Staff)
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            सदस्य को email + password दिया जाता है जिससे वे सीधे lms.nasven.com/login से प्रवेश कर सकें।
          </p>
        </div>
        <Field label="पूरा नाम (Full Name) *">
          <input value={fullName} onChange={(e) => setFullName(e.target.value)} required placeholder="उदा. आचार्य शिव शर्मा" className={inputCls} />
        </Field>
        <Field label="Email Address *">
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="teacher@school.com" className={inputCls} />
        </Field>
        <Field label="भूमिका (Role) *">
          <select value={role} onChange={(e) => setRole(e.target.value)} className={inputCls}>
            {CREATABLE_ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="प्रारंभिक पासवर्ड (min 8 characters) *">
          <div className="relative">
            <KeyRound className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={8}
              placeholder="कम से कम 8 अक्षर"
              className={`${inputCls} pl-9`}
            />
          </div>
        </Field>
        <div className="md:col-span-2">
          <button
            type="submit"
            disabled={busy}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 text-slate-950 font-bold text-xs inline-flex items-center gap-2 transition cursor-pointer disabled:opacity-50"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            सदस्य जोड़ें
          </button>
        </div>
      </form>

      {/* Members list */}
      <div className="p-6 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-3">
        <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
          <Users className="w-4 h-4 text-amber-400" /> संस्था के सदस्य ({members.length})
        </h3>
        {loading ? (
          <div className="py-6 flex justify-center">
            <div className="w-6 h-6 border-4 border-amber-500/30 border-t-amber-500 rounded-full animate-spin"></div>
          </div>
        ) : members.length === 0 ? (
          <div className="py-6 text-center text-slate-500 text-xs">कोई सदस्य नहीं — ऊपर से पहला सदस्य जोड़ें।</div>
        ) : (
          members.map((m) => (
            <div key={m.id} className="flex items-center justify-between p-4 rounded-xl bg-slate-950/60 border border-slate-800 text-xs">
              <div className="space-y-1">
                <p className="font-semibold text-slate-100">
                  {m.fullName}
                  <span className="ml-2 px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-300 text-[10px] font-mono border border-emerald-500/25">
                    {ROLE_LABELS[m.role] || m.role}
                  </span>
                </p>
                <p className="text-slate-500 font-mono">{m.email}</p>
              </div>
              <button
                onClick={() => handleDelete(m.id, m.fullName)}
                disabled={busy || m.role === 'OWNER'}
                title={m.role === 'OWNER' ? 'Owner ko hata nahi sakte' : 'हटाएं'}
                className="p-2 rounded-lg bg-slate-800 hover:bg-rose-950/40 text-slate-400 hover:text-rose-400 transition cursor-pointer disabled:opacity-30"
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