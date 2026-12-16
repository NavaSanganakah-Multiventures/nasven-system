'use client';

import React, { useState } from 'react';
import { KeyRound, ShieldAlert, CheckCircle2, Lock, Eye, EyeOff } from 'lucide-react';
import { adminApi } from '@/lib/admin-api';

interface SecurityCredentialsFormProps {
  token: string | null;
  adminEmail: string;
}

export function SecurityCredentialsForm({ token, adminEmail }: SecurityCredentialsFormProps) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;

    if (newPassword.length < 8) {
      setMessage({ text: 'नया पासवर्ड कम से कम 8 अक्षरों का होना चाहिए।', isError: true });
      return;
    }
    if (newPassword !== confirmPassword) {
      setMessage({ text: 'नया पासवर्ड और पुष्टि पासवर्ड मेल नहीं खाते।', isError: true });
      return;
    }

    setIsSubmitting(true);
    setMessage(null);
    try {
      let res = await adminApi.changePassword(token, currentPassword, newPassword);
      // Step-up gate: a session that has not re-authenticated recently is
      // refused with REAUTH_REQUIRED. The current-password field above is
      // the proof — re-authenticate with it and retry once.
      if (!res.success && res.error?.code === 'REAUTH_REQUIRED') {
        const reauth = await adminApi.reauthenticate(token, currentPassword);
        if (reauth.success) {
          res = await adminApi.changePassword(token, currentPassword, newPassword);
        } else {
          setMessage({ text: reauth.error?.message || 'पुनः प्रमाणीकरण विफल रहा।', isError: true });
          return;
        }
      }
      if (res.success) {
        setMessage({ text: res.message || 'पासवर्ड सफलतापूर्वक बदल दिया गया है!', isError: false });
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
      } else {
        setMessage({ text: res.error?.message || 'पासवर्ड परिवर्तन विफल रहा।', isError: true });
      }
    } catch {
      setMessage({ text: 'सर्वर से संपर्क करने में त्रुटि आई।', isError: true });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Change Password Card */}
      <div className="p-6 rounded-2xl bg-[#080d1a] border border-slate-800 space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
            <Lock className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-100">पासवर्ड परिवर्तित करें (Change Password)</h3>
            <p className="text-[11px] text-slate-400">खाता: {adminEmail}</p>
          </div>
        </div>

        {message && (
          <div className={`p-3 rounded-xl text-xs border ${message.isError ? 'bg-rose-500/10 border-rose-500/30 text-rose-400' : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'}`}>
            {message.text}
          </div>
        )}

        <form onSubmit={handleChangePassword} className="space-y-3.5">
          <div>
            <label className="text-xs text-slate-300 block mb-1">वर्तमान पासवर्ड (Current Password)</label>
            <input
              type={showPass ? 'text' : 'password'}
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
              placeholder="••••••••••••"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-100 placeholder-slate-600 focus:outline-none focus:border-amber-500/50"
            />
          </div>

          <div>
            <label className="text-xs text-slate-300 block mb-1">नया पासवर्ड (New Password - Min 8 chars)</label>
            <div className="relative">
              <input
                type={showPass ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                placeholder="नया गुप्त पासवर्ड दर्ज करें"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-100 placeholder-slate-600 focus:outline-none focus:border-amber-500/50 pr-9"
              />
              <button
                type="button"
                onClick={() => setShowPass(!showPass)}
                className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-200"
              >
                {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="text-xs text-slate-300 block mb-1">नया पासवर्ड पुष्टि करें (Confirm New Password)</label>
            <input
              type={showPass ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              placeholder="नया पासवर्ड पुनः दर्ज करें"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-100 placeholder-slate-600 focus:outline-none focus:border-amber-500/50"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition cursor-pointer shadow-lg shadow-amber-500/10 flex items-center justify-center gap-2"
          >
            {isSubmitting ? 'पासवर्ड अपडेट हो रहा है...' : 'सुरक्षित पासवर्ड अपडेट करें'}
          </button>
        </form>
      </div>

      {/* 2FA Status & Guidance Card */}
      <div className="p-6 rounded-2xl bg-[#080d1a] border border-slate-800 space-y-4 flex flex-col justify-between">
        <div className="space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
              <KeyRound className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-100">सॉवरेन 2FA सुरक्षा नीतियां (Security Architecture)</h3>
              <p className="text-[11px] text-slate-400">द्वि-स्तरीय प्रमाणीकरण एवं स्वचालित सुरक्षा अलर्ट</p>
            </div>
          </div>

          <div className="space-y-2 text-xs text-slate-300">
            <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800/80 flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-slate-200">ज़ेप्टोमेल रिले द्वारा 6-अंकीय OTP:</span>
                <p className="text-[11px] text-slate-400 mt-0.5">लॉगिन के समय ईमेल पर क्रिप्टोग्राफिक SHA-256 टोकन भेजा जाता है जिसकी वैधता 5 मिनट होती है।</p>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800/80 flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-slate-200">स्लाइडिंग-विंडो ब्रूट-फोर्स सुरक्षा:</span>
                <p className="text-[11px] text-slate-400 mt-0.5">5 लगातार गलत प्रयासों के बाद खाता 15 मिनट के लिए स्वतः अवरुद्ध हो जाता है।</p>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800/80 flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-slate-200">नए उपकरण पर त्वरित ईमेल अलर्ट:</span>
                <p className="text-[11px] text-slate-400 mt-0.5">किसी भी नए IP या ब्राउज़र से लॉगिन होते ही उपयोगकर्ता को अलर्ट प्रेषित किया जाता है।</p>
              </div>
            </div>
          </div>
        </div>

        <div className="p-3 rounded-xl bg-amber-500/5 border border-amber-500/20 text-[11px] text-amber-300/80">
          ⚠️ पासवर्ड बदलने पर वर्तमान सत्र को छोड़कर अन्य सभी उपकरणों से स्वतः लॉगआउट हो जाता है।
        </div>
      </div>
    </div>
  );
}
