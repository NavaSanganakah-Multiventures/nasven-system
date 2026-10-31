'use client';

import React, { useState } from 'react';
import { Mail, Lock, User, Building2 } from 'lucide-react';
import { SubmitButton } from './StudentRegisterForm';

const ORG_TYPES = [
  { value: 'SCHOOL', label: 'विद्यालय (School)' },
  { value: 'GURUKUL', label: 'गुरुकुल (Gurukul)' },
  { value: 'UNIVERSITY', label: 'विश्वविद्यालय (University)' },
  { value: 'COLLEGE', label: 'महाविद्यालय (College)' },
  { value: 'BUSINESS', label: 'संस्थान (Business/Institute)' },
];

export interface OrgFormResult {
  name: string;
  orgType: string;
  contactEmail?: string;
  contactPhone?: string;
  // Account step (sirf tab jab user logged-in NAHI hai)
  accountName?: string;
  accountEmail?: string;
  accountPassword?: string;
}

interface OrgRegisterFormProps {
  isLoading: boolean;
  isLoggedIn: boolean;
  onError: (msg: string) => void;
  onLoading: (v: boolean) => void;
  onSubmit: (data: OrgFormResult) => Promise<void>;
}

/**
 * ENTERPRISE IDENTITY MODEL — "pehle account, phir organization".
 * Logged-in user → sirf org details. Naya user → 2 steps: account + org.
 */
export function OrgRegisterForm({ isLoading, isLoggedIn, onError, onLoading, onSubmit }: OrgRegisterFormProps) {
  const [step, setStep] = useState<1 | 2>(isLoggedIn ? 2 : 1);
  const [orgName, setOrgName] = useState('');
  const [orgType, setOrgType] = useState('SCHOOL');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [accountName, setAccountName] = useState('');
  const [accountEmail, setAccountEmail] = useState('');
  const [accountPassword, setAccountPassword] = useState('');

  const handleAccountSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setStep(2);
  };

  const handleOrgSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    onError('');
    onLoading(true);
    try {
      await onSubmit({
        name: orgName.trim(),
        orgType,
        contactEmail: contactEmail.trim() || undefined,
        contactPhone: contactPhone.trim() || undefined,
        accountName: isLoggedIn ? undefined : accountName.trim(),
        accountEmail: isLoggedIn ? undefined : accountEmail.trim(),
        accountPassword: isLoggedIn ? undefined : accountPassword,
      });
    } catch {
      onError('संस्था पंजीकरण विफल रहा। कृपया पुनः प्रयास करें।');
    } finally {
      onLoading(false);
    }
  };

  const inputCls =
    'w-full bg-slate-950 border border-slate-800 rounded-xl py-2.5 pl-10 pr-4 text-sm focus:outline-none focus:border-amber-500/50 focus:ring-1 focus:ring-amber-500/50 transition-all text-slate-200 placeholder:text-slate-600';
  const selectCls =
    'w-full bg-slate-950 border border-slate-800 rounded-xl py-2.5 pl-4 pr-4 text-sm focus:outline-none focus:border-amber-500/50 focus:ring-1 focus:ring-amber-500/50 transition-all text-slate-200';

  if (!isLoggedIn && step === 1) {
    return (
      <form onSubmit={handleAccountSubmit} className="space-y-4">
        <div className="px-3 py-2 rounded-lg bg-amber-500/5 border border-amber-500/20 text-[11px] text-amber-200">
          चरण 1/2: पहले आपका खाता (account) बनता है — फिर संस्था बनेगी।
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-slate-300 ml-1">आपका पूरा नाम *</label>
          <div className="relative">
            <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <input type="text" value={accountName} onChange={(e) => setAccountName(e.target.value)} className={inputCls} placeholder="उदा. आचार्य राम शर्मा" required />
          </div>
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-slate-300 ml-1">Email Address *</label>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <input type="email" value={accountEmail} onChange={(e) => setAccountEmail(e.target.value)} className={inputCls} placeholder="principal@school.com" required />
          </div>
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-slate-300 ml-1">Password (min 8) *</label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <input type="password" value={accountPassword} onChange={(e) => setAccountPassword(e.target.value)} className={inputCls} placeholder="Create a strong password" required minLength={8} />
          </div>
        </div>
        <SubmitButton isLoading={false} label="आगे बढ़ें (संस्था विवरण)" />
      </form>
    );
  }

  return (
    <form onSubmit={handleOrgSubmit} className="space-y-4">
      {!isLoggedIn && (
        <div className="px-3 py-2 rounded-lg bg-amber-500/5 border border-amber-500/20 text-[11px] text-amber-200">
          चरण 2/2: संस्था का विवरण — खाता: {accountEmail} ✓
        </div>
      )}
      <div className="space-y-1.5">
        <label className="text-xs font-medium text-slate-300 ml-1">संस्था का नाम *</label>
        <div className="relative">
          <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input type="text" value={orgName} onChange={(e) => setOrgName(e.target.value)} className={inputCls} placeholder="उदा. आदर्श गुरुकुल" required />
        </div>
      </div>
      <div className="space-y-1.5">
        <label className="text-xs font-medium text-slate-300 ml-1">संस्था का प्रकार *</label>
        <select value={orgType} onChange={(e) => setOrgType(e.target.value)} className={selectCls}>
          {ORG_TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-1.5">
        <label className="text-xs font-medium text-slate-300 ml-1">संपर्क Email (वैकल्पिक)</label>
        <div className="relative">
          <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} className={inputCls} placeholder="office@school.com" />
        </div>
      </div>
      <div className="space-y-1.5">
        <label className="text-xs font-medium text-slate-300 ml-1">संपर्क Phone (वैकल्पिक)</label>
        <div className="relative">
          <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input type="text" value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} className={inputCls} placeholder="+91..." />
        </div>
      </div>
      <p className="text-[10px] text-slate-500 leading-relaxed">
        {isLoggedIn
          ? 'आप इस संस्था के Owner बन जाएँगे — आपका मौजूदा खाता ही इस्तेमाल होगा।'
          : 'खाता बनते ही आप इस संस्था के Owner बन जाएँगे और login ho jayenge।'}{' '}
        Public listing (marketplace) ke liye NASVEN verification आवश्यक है।
      </p>
      {!isLoggedIn && (
        <button type="button" onClick={() => setStep(1)} className="text-[11px] text-slate-400 hover:text-slate-200 underline cursor-pointer">
          ← खाता विवरण बदलें
        </button>
      )}
      <SubmitButton isLoading={isLoading} label="संस्था बनाएँ" />
    </form>
  );
}