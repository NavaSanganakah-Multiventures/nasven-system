'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Shield, ArrowRight, Lock, Mail, KeyRound, ArrowLeft, Loader2, RefreshCw } from 'lucide-react';
import { adminApi } from '@/lib/admin-api';
import { ADMIN_AUTH_NOTICE_KEY } from '@/lib/use-admin-session';

interface AdminLoginModalProps {
  onSuccess: (token: string, user: any, refreshToken?: string) => void;
}

export function AdminLoginModal({ onSuccess }: AdminLoginModalProps) {
  const [step, setStep] = useState<'CREDENTIALS' | 'OTP'>('CREDENTIALS');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [twoFactorToken, setTwoFactorToken] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [countdown, setCountdown] = useState(300);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const otpInputRef = useRef<HTMLInputElement>(null);

  // A dead session is surfaced as a calm notice, not as a red 401 sentence.
  useEffect(() => {
    try {
      const stored = sessionStorage.getItem(ADMIN_AUTH_NOTICE_KEY);
      if (stored) {
        sessionStorage.removeItem(ADMIN_AUTH_NOTICE_KEY);
        setNotice(stored);
      }
    } catch {
      // Ignore storage restrictions; the modal is still usable.
    }
  }, []);

  useEffect(() => {
    if (step !== 'OTP' || countdown <= 0) return;
    const t = setInterval(() => setCountdown((c) => c - 1), 1000);
    return () => clearInterval(t);
  }, [step, countdown]);

  useEffect(() => {
    if (step === 'OTP') setTimeout(() => otpInputRef.current?.focus(), 100);
  }, [step]);

  const verifyAndProceed = (token: string, user: any, refreshToken?: string) => {
    let isSuper = user?.isSuperAdmin === true;
    if (!isSuper) {
      try {
        const p = JSON.parse(atob(token.split('.')[1]));
        isSuper = p?.isSuperAdmin === true;
      } catch {
        isSuper = false;
      }
    }
    if (!isSuper) {
      setError('पहुँच अस्वीकृत: केवल अधिकृत सुपरएडमिन ही प्रवेश कर सकते हैं।');
      return;
    }
    onSuccess(token, user, refreshToken);
  };

  const handleCredentialsSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      const res = await adminApi.login(email.trim(), password);
      if (res.data?.requiresTwoFactor && res.data?.twoFactorToken) {
        setTwoFactorToken(res.data.twoFactorToken);
        setStep('OTP');
        setCountdown(300);
        setOtpCode('');
      } else if (res.success && res.data?.tokens?.accessToken) {
        verifyAndProceed(res.data.tokens.accessToken, res.data.user, res.data.tokens?.refreshToken);
      } else if (res.error?.code === 'ADMIN_ACCESS_DENIED') {
        setError('पहुँच अस्वीकृत: यह खाता सुपरएडमिन नहीं है।');
      } else if (res.error?.code === 'AUTH_FAILED') {
        setError('ईमेल या पासवर्ड गलत है। कृपया जाँचें।');
      } else if (res.error?.code === 'ACCOUNT_LOCKED') {
        setError(res.error?.message || 'अत्यधिक असफल प्रयासों के कारण खाता अस्थायी रूप से अवरुद्ध है।');
      } else {
        setError(res.error?.message || 'अमान्य सुपरएडमिन क्रेडेंशियल्स। कृपया अपनी जानकारी जाँचें।');
      }
    } catch (err: any) {
      setError(err.message || 'NASVEN कोर गेटवे से संपर्क विफल।');
    } finally {
      setIsLoading(false);
    }
  };

  const handleOtpSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!twoFactorToken || !otpCode.trim()) {
      setError('कृपया 6-अंकीय OTP कोड दर्ज करें।');
      return;
    }
    setError(null);
    setIsLoading(true);

    try {
      const res = await adminApi.verifyTwoFactor(twoFactorToken, otpCode.trim());
      if (res.success && res.data?.tokens?.accessToken) {
        verifyAndProceed(res.data.tokens.accessToken, res.data.user, res.data.tokens?.refreshToken);
      } else {
        setError(res.error?.message || 'अमान्य अथवा समय-समाप्त OTP कोड। कृपया पुनः प्रयास करें।');
      }
    } catch (err: any) {
      setError(err.message || 'OTP सत्यापन विफल।');
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (!twoFactorToken) {
      handleCredentialsSubmit();
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const res = await adminApi.resendTwoFactor(twoFactorToken);
      if (res.success) {
        setCountdown(300);
      } else {
        setError(res.error?.message || 'OTP पुनः भेजने में त्रुटि आई।');
      }
    } catch {
      setError('सर्वर से संपर्क नहीं हो सका।');
    } finally {
      setIsLoading(false);
    }
  };

  const formatTime = (secs: number) =>
    `${Math.floor(secs / 60).toString().padStart(2, '0')}:${(secs % 60).toString().padStart(2, '0')}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
      <div className="w-full max-w-md rounded-2xl bg-[#090e1c] border border-amber-500/30 p-8 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600" />

        <div className="text-center space-y-2 mb-6">
          <div className="w-12 h-12 mx-auto rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 shadow-inner">
            {step === 'OTP' ? <KeyRound className="w-6 h-6 text-amber-400 animate-pulse" /> : <Shield className="w-6 h-6 text-amber-400" />}
          </div>
          <h2 className="text-xl font-bold font-serif text-slate-100 tracking-tight">
            {step === 'OTP' ? 'द्वि-चरणीय सुरक्षा सत्यापन (2FA OTP)' : 'NASVEN मास्टर सुपरएडमिन कंसोल'}
          </h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            {step === 'OTP'
              ? `आपके अधिकृत ईमेल (${email.trim()}) पर भेजा गया 6-अंकीय सत्यापन कोड दर्ज करें।`
              : 'नवसंगणकः मल्टीवेंचर्स (ओपीसी) प्राइवेट लिमिटेड के केंद्रीय प्रबंधन पोर्टल में प्रवेश करें।'}
          </p>
        </div>

        {notice && !error && (
          <div className="mb-5 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs">
            {notice}
          </div>
        )}

        {error && (
          <div className="mb-5 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs">
            {error}
          </div>
        )}

        {step === 'CREDENTIALS' ? (
          <form onSubmit={handleCredentialsSubmit} className="space-y-4">
            <div>
              <label className="block text-[11px] font-medium text-slate-300 mb-1.5">Superadmin Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@nasven.com"
                  className="w-full pl-9 pr-3 py-2.5 bg-slate-950/80 border border-slate-800 rounded-xl text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-amber-500/60 transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-300 mb-1.5">Master Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full pl-9 pr-3 py-2.5 bg-slate-950/80 border border-slate-800 rounded-xl text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-amber-500/60 transition"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 transition cursor-pointer disabled:opacity-50"
            >
              {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <>सुरक्षित प्रवेश करें <ArrowRight className="w-3.5 h-3.5" /></>}
            </button>
          </form>
        ) : (
          <form onSubmit={handleOtpSubmit} className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-[11px] font-medium text-slate-300">6-Digit Email OTP</label>
                <span className={`text-[10px] font-mono ${countdown < 60 ? 'text-rose-400' : 'text-amber-400'}`}>
                  शेष समय: {formatTime(countdown)}
                </span>
              </div>
              <input
                ref={otpInputRef}
                type="text"
                required
                maxLength={6}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
                placeholder="000000"
                className="w-full text-center py-3 bg-slate-950 border border-amber-500/40 rounded-xl text-xl font-mono font-bold tracking-[0.5em] text-amber-300 placeholder:text-slate-700 focus:outline-none focus:border-amber-400 transition shadow-inner"
              />
            </div>

            <button
              type="submit"
              disabled={isLoading || otpCode.length !== 6 || countdown === 0}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 transition cursor-pointer disabled:opacity-50"
            >
              {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <>सत्यापित करें एवं प्रवेश करें <ArrowRight className="w-3.5 h-3.5" /></>}
            </button>

            <div className="flex items-center justify-between pt-2 text-xs">
              <button
                type="button"
                onClick={() => { setStep('CREDENTIALS'); setOtpCode(''); setError(null); }}
                className="text-slate-400 hover:text-slate-200 flex items-center gap-1 transition cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> वापस जाएं
              </button>
              <button
                type="button"
                disabled={isLoading}
                onClick={handleResendOtp}
                className="text-amber-400 hover:text-amber-300 flex items-center gap-1 transition cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" /> पुनः OTP भेजें
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
