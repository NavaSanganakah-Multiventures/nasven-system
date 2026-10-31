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

interface OrgRegisterFormProps {
  isLoading: boolean;
  onError: (msg: string) => void;
  onLoading: (v: boolean) => void;
  onSubmit: (data: {
    name: string;
    orgType: string;
    ownerName: string;
    ownerEmail: string;
    ownerPhone?: string;
    ownerPassword: string;
  }) => Promise<void>;
}

/** संस्था (School/Gurukul/University) self-service registration — org + OWNER */
export function OrgRegisterForm({ isLoading, onError, onLoading, onSubmit }: OrgRegisterFormProps) {
  const [orgName, setOrgName] = useState('');
  const [orgType, setOrgType] = useState('SCHOOL');
  const [ownerName, setOwnerName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerPhone, setOwnerPhone] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    onError('');
    onLoading(true);
    try {
      await onSubmit({
        name: orgName.trim(),
        orgType,
        ownerName: ownerName.trim(),
        ownerEmail: ownerEmail.trim(),
        ownerPhone: ownerPhone.trim() || undefined,
        ownerPassword,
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

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <label className="text-xs font-medium text-slate-300 ml-1">संस्था का नाम *</label>
        <div className="relative">
          <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            type="text"
            value={orgName}
            onChange={(e) => setOrgName(e.target.value)}
            className={inputCls}
            placeholder="उदा. आदर्श गुरुकुल"
            required
          />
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
        <label className="text-xs font-medium text-slate-300 ml-1">आपका (Owner) पूरा नाम *</label>
        <div className="relative">
          <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            type="text"
            value={ownerName}
            onChange={(e) => setOwnerName(e.target.value)}
            className={inputCls}
            placeholder="उदा. आचार्य राम शर्मा"
            required
          />
        </div>
      </div>
      <div className="space-y-1.5">
        <label className="text-xs font-medium text-slate-300 ml-1">Owner Email *</label>
        <div className="relative">
          <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            type="email"
            value={ownerEmail}
            onChange={(e) => setOwnerEmail(e.target.value)}
            className={inputCls}
            placeholder="principal@school.com"
            required
          />
        </div>
      </div>
      <div className="space-y-1.5">
        <label className="text-xs font-medium text-slate-300 ml-1">Phone (वैकल्पिक)</label>
        <div className="relative">
          <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            type="text"
            value={ownerPhone}
            onChange={(e) => setOwnerPhone(e.target.value)}
            className={inputCls}
            placeholder="+91..."
          />
        </div>
      </div>
      <div className="space-y-1.5">
        <label className="text-xs font-medium text-slate-300 ml-1">Owner पासवर्ड (min 8)*</label>
        <div className="relative">
          <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            type="password"
            value={ownerPassword}
            onChange={(e) => setOwnerPassword(e.target.value)}
            className={inputCls}
            placeholder="Create a strong password"
            required
            minLength={8}
          />
        </div>
      </div>
      <p className="text-[10px] text-slate-500 leading-relaxed">
        संस्था बनते ही आप उसके Owner बन जाएँगे और turant login kar sakte hain। Public listing
        (marketplace) ke liye NASVEN verification आवश्यक है।
      </p>
      <SubmitButton isLoading={isLoading} label="संस्था बनाएँ" />
    </form>
  );
}