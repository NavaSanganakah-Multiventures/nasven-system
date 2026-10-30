'use client';

import React, { useState } from 'react';
import { Mail, ShieldCheck, Send, CheckCircle2, AlertCircle, Lock } from 'lucide-react';
import { AdminSmtpSettings } from '@/lib/admin-api';

interface SmtpManagementViewProps {
  smtpSettings: AdminSmtpSettings | null;
  onSaveSmtp: (data: any) => Promise<boolean>;
  onTriggerTestPing: () => void;
}

export function SmtpManagementView({
  smtpSettings,
  onSaveSmtp,
  onTriggerTestPing,
}: SmtpManagementViewProps) {
  const [host, setHost] = useState(smtpSettings?.smtpHost || '');
  const [port, setPort] = useState(smtpSettings?.smtpPort || 587);
  const [secure, setSecure] = useState(smtpSettings?.smtpSecure || false);
  const [user, setUser] = useState(smtpSettings?.smtpUser || '');
  const [password, setPassword] = useState('');
  const [fromEmail, setFromEmail] = useState(smtpSettings?.fromEmail || '');
  const [fromName, setFromName] = useState(smtpSettings?.fromName || '');
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setMessage(null);

    const success = await onSaveSmtp({
      smtpHost: host,
      smtpPort: Number(port),
      smtpSecure: secure,
      smtpUser: user,
      smtpPass: password || undefined,
      fromEmail,
      fromName,
    });

    setIsSaving(false);
    if (success) {
      setMessage({ text: 'कस्टम SMTP सेटिंग्स सफलतापूर्वक सुरक्षित की गईं (AES-256-GCM Encrypted)।', isError: false });
    } else {
      setMessage({ text: 'सेटिंग्स सहेजने में त्रुटि आई। कृपया विवरण जांचें।', isError: true });
    }
  };

  return (
    <div className="space-y-6">
      {/* Title */}
      <div>
        <h2 className="text-lg font-bold text-slate-100 font-serif">डुअल-ज़ोन एंटरप्राइज SMTP मेलर कंट्रोल</h2>
        <p className="text-xs text-slate-400">
          प्लेटफ़ॉर्म और संस्थाओं के लिए इन-हाउस सुरक्षित मेलर आर्किटेक्चर (AES-256-GCM सिफर सुरक्षित)।
        </p>
      </div>

      {/* Dual-Zone Explanation Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-5 rounded-2xl bg-[#080d1a] border border-slate-800 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-400">
            <Mail className="w-4 h-4" />
            <span>ज़ोन 1: प्लेटफ़ॉर्म डिफ़ॉल्ट मेलर (Master System Zone)</span>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            सिस्टम 2FA OTPs, पासवर्ड रीसेट लिंक्स, और संस्थागत इनवॉइस भेजने हेतु केंद्रीय वीपीएस से संचालित होता है।
          </p>
          <span className="inline-flex text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
            सिस्टम स्तर पर सक्रिय
          </span>
        </div>

        <div className="p-5 rounded-2xl bg-[#080d1a] border border-amber-500/25 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-400">
            <Lock className="w-4 h-4" />
            <span>ज़ोन 2: संस्थागत कस्टम मेलर (AES-256-GCM Encrypted)</span>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            स्कूल और गुरुकुल अपने डोमेन (जैसे admissions@gurukul.edu) से छात्र रिपोर्ट कार्ड व टीसी डिलीवरी हेतु उपयोग करते हैं।
          </p>
          <span className="inline-flex text-[10px] font-mono text-amber-300 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
            एंटरप्राइज फीचर गेटेड
          </span>
        </div>
      </div>

      {/* Settings Form and Test Area */}
      <div className="rounded-2xl bg-[#080d1a] border border-slate-800/80 p-6 shadow-xl space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-amber-400" />
            <h3 className="text-sm font-bold text-slate-100">संस्थागत SMTP क्रेडेंशियल्स कॉन्फ़िगर करें</h3>
          </div>
          <button
            type="button"
            onClick={onTriggerTestPing}
            className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-emerald-500/30 text-emerald-400 text-xs font-semibold flex items-center gap-2 transition cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>डायग्नोस्टिक टेस्ट पिंग चलाएं (Test Connection)</span>
          </button>
        </div>

        {message && (
          <div className={`p-3 rounded-xl text-xs flex items-center gap-2 ${message.isError ? 'bg-rose-500/10 border border-rose-500/30 text-rose-400' : 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-400'}`}>
            {message.isError ? <AlertCircle className="w-4 h-4 shrink-0" /> : <CheckCircle2 className="w-4 h-4 shrink-0" />}
            <span>{message.text}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-medium text-slate-300 mb-1">SMTP Hostname</label>
              <input
                type="text"
                required
                value={host}
                onChange={(e) => setHost(e.target.value)}
                placeholder="smtp.institution.edu"
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-amber-500/50"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-300 mb-1">SMTP Port</label>
              <input
                type="number"
                required
                value={port}
                onChange={(e) => setPort(Number(e.target.value))}
                placeholder="587"
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-amber-500/50"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-medium text-slate-300 mb-1">Auth Username</label>
              <input
                type="text"
                required
                value={user}
                onChange={(e) => setUser(e.target.value)}
                placeholder="admissions@institution.edu"
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-amber-500/50"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-300 mb-1">Auth Password (AES-256-GCM Encrypted)</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={smtpSettings?.hasCustomSmtp ? '•••••••••••• (सुरक्षित है)' : 'पासवर्ड दर्ज करें'}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-amber-500/50"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-medium text-slate-300 mb-1">Sender Email Address</label>
              <input
                type="email"
                required
                value={fromEmail}
                onChange={(e) => setFromEmail(e.target.value)}
                placeholder="admissions@institution.edu"
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-amber-500/50"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-300 mb-1">Sender Display Name</label>
              <input
                type="text"
                value={fromName}
                onChange={(e) => setFromName(e.target.value)}
                placeholder="Shri Sharda Gurukul Admissions"
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-amber-500/50"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="smtpSecure"
              checked={secure}
              onChange={(e) => setSecure(e.target.checked)}
              className="rounded bg-slate-950 border-slate-800 text-amber-500 focus:ring-0"
            />
            <label htmlFor="smtpSecure" className="text-xs text-slate-300 cursor-pointer">
              SSL/TLS डायरेक्ट हैंडशेक सक्षम करें (Port 465 के लिए अनुशंसित)
            </label>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={isSaving}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 text-slate-950 font-bold text-xs shadow-lg shadow-amber-500/20 transition cursor-pointer disabled:opacity-50"
            >
              {isSaving ? 'सहेजा जा रहा है...' : 'कस्टम सेटिंग्स सहेजें'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
