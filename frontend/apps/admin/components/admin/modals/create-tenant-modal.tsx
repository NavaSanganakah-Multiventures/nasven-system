'use client';

import React, { useState } from 'react';
import { X, Building2, Loader2, Plus } from 'lucide-react';

interface CreateTenantModalProps {
  onClose: () => void;
  onCreated: () => void;
  token: string;
  createTenant: (token: string, payload: any) => Promise<{ success: boolean; message?: string; error?: any }>;
}

const ORG_TYPES = ['SCHOOL', 'GURUKUL', 'COLLEGE', 'BUSINESS', 'ENTERPRISE'];

/** नई संस्था (School/Gurukul) onboarding — OWNER account ke saath */
export function CreateTenantModal({ onClose, onCreated, token, createTenant }: CreateTenantModalProps) {
  const [name, setName] = useState('');
  const [orgType, setOrgType] = useState('SCHOOL');
  const [ownerName, setOwnerName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerPhone, setOwnerPhone] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !ownerName.trim() || !ownerEmail.trim() || ownerPassword.length < 8) return;
    setBusy(true);
    setError(null);
    const res = await createTenant(token, {
      name: name.trim(),
      orgType,
      ownerEmail: ownerEmail.trim(),
      ownerName: ownerName.trim(),
      ownerPhone: ownerPhone.trim() || undefined,
      ownerPassword,
    });
    setBusy(false);
    if (res.success) {
      onCreated();
    } else {
      setError(res.message || (res.error && res.error.message) || 'संस्था निर्माण विफल।');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-100 flex items-center space-x-2">
            <Building2 className="w-4 h-4 text-amber-400" />
            <span>नई संस्था पंजीकृत करें (School/Gurukul)</span>
          </h3>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="px-4 py-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">{error}</div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <Field label="संस्था का नाम *">
            <input value={name} onChange={(e) => setName(e.target.value)} required placeholder="उदा. आदर्श गुरुकुल, रायसेन" className={inputCls} />
          </Field>
          <Field label="संस्था का प्रकार *">
            <select value={orgType} onChange={(e) => setOrgType(e.target.value)} className={inputCls}>
              {ORG_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </Field>
          <Field label="संस्था प्रमुख (Owner) का पूरा नाम *">
            <input value={ownerName} onChange={(e) => setOwnerName(e.target.value)} required placeholder="उदा. आचार्य राम शर्मा" className={inputCls} />
          </Field>
          <Field label="Owner Email *">
            <input type="email" value={ownerEmail} onChange={(e) => setOwnerEmail(e.target.value)} required placeholder="owner@school.com" className={inputCls} />
          </Field>
          <Field label="Owner Phone (वैकल्पिक)">
            <input value={ownerPhone} onChange={(e) => setOwnerPhone(e.target.value)} placeholder="+91..." className={inputCls} />
          </Field>
          <Field label="Owner का प्रारंभिक पासवर्ड (min 8)*">
            <input type="text" value={ownerPassword} onChange={(e) => setOwnerPassword(e.target.value)} required minLength={8} placeholder="कम से कम 8 अक्षर" className={inputCls} />
          </Field>

          <div className="flex justify-end space-x-2 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs hover:bg-slate-700 transition cursor-pointer">
              रद्द करें
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold inline-flex items-center gap-2 transition cursor-pointer disabled:opacity-50"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              संस्था बनाएं
            </button>
          </div>
        </form>

        <p className="text-[11px] text-slate-500">
          Owner को apne email-password se lms.nasven.com/login पर प्रवेश मिलेगा — वे अपनी संस्था के courses, teachers और students अलग-अलग manage करेंगे (org isolation).
        </p>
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