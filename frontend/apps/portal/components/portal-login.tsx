'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Shield, ArrowRight, Lock, Mail, KeyRound, ArrowLeft, Loader2 } from 'lucide-react';
import { PortalApi } from '../lib/portal-api';

interface PortalLoginProps {
  onSuccess: (token: string, user: any, refreshToken?: string) => void;
}

export function PortalLogin({ onSuccess }: PortalLoginProps) {
  const [step, setStep] = useState<'CREDENTIALS' | 'OTP'>('CREDENTIALS');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [twoFactorToken, setTwoFactorToken] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [countdown, setCountdown] = useState(300);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const otpInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (step !== 'OTP' || countdown <= 0) return;
    const t = setInterval(() => setCountdown((c) => c - 1), 1000);
    return () => clearInterval(t);
  }, [step, countdown]);

  useEffect(() => {
    if (step === 'OTP') setTimeout(() => otpInputRef.current?.focus(), 100);
  }, [step]);

  const handleCredentialsSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      const res = await PortalApi.login(email.trim(), password);
      if (res.data?.requiresTwoFactor && res.data?.twoFactorToken) {
        setTwoFactorToken(res.data.twoFactorToken);
        setStep('OTP');
        setCountdown(300);
        setOtpCode('');
      } else if (res.success && res.data?.tokens?.accessToken) {
        onSuccess(res.data.tokens.accessToken, res.data.user, res.data.tokens?.refreshToken);
      } else {
        setError(res.error?.message || 'अमान्य क्रेडेंशियल्स। कृपया अपनी जानकारी जाँचें।');
      }
    } catch (err: any) {
      setError(err.message || 'सर्वर से संपर्क नहीं हो सका।');
    } finally {
      setIsLoading(false);
    }
  };

  const handleOtpSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!twoFactorToken || otpCode.length !== 6) return;
    setError(null);
    setIsLoading(true);

    try {
      const res = await PortalApi.verify2FA(twoFactorToken, otpCode);
      if (res.success && res.data?.tokens?.accessToken) {
        onSuccess(res.data.tokens.accessToken, res.data.user, res.data.tokens?.refreshToken);
      } else {
        setError(res.error?.message || 'अमान्य अथवा समय-समाप्त OTP कोड।');
      }
    } catch (err: any) {
      setError(err.message || 'OTP सत्यापन विफल।');
    } finally {
      setIsLoading(false);
    }
  };

  const formatTime = (secs: number) =>
    `${Math.floor(secs / 60).toString().padStart(2, '0')}:${(secs % 60).toString().padStart(2, '0')}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
      <div className="w-full max-w-md rounded-2xl bg-[#090e1c] border border-emerald-500/30 p-8 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600" />

        <div className="text-center space-y-2 mb-6">
          <div className="w-12 h-12 mx-auto rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shadow-inner">
            {step === 'OTP' ? <KeyRound className="w-6 h-6 animate-pulse" /> : <Shield className="w-6 h-6" />}
          </div>
          <h2 className="text-xl font-bold font-serif text-slate-100 tracking-tight">
            {step === 'OTP' ? '2-Step Verification (OTP)' : 'NASVEN Client Portal'}
          </h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            {step === 'OTP'
              ? `Enter the 6-digit verification code sent to ${email.trim()}`
              : 'Sign in to access your deliverables, GitHub & Cloudflare integrations, and project status.'}
          </p>
        </div>

        {error && (
          <div className="mb-5 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs">
            {error}
          </div>
        )}

        {step === 'CREDENTIALS' ? (
          <form onSubmit={handleCredentialsSubmit} className="space-y-4">
            <div>
              <label className="block text-[11px] font-medium text-slate-300 mb-1.5">Client Email</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="client@organization.com"
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-emerald-500 transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-300 mb-1.5">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-emerald-500 transition"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading || !email || !password}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 transition cursor-pointer disabled:opacity-50"
            >
              {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <>Sign In to Portal <ArrowRight className="w-3.5 h-3.5" /></>}
            </button>
          </form>
        ) : (
          <form onSubmit={handleOtpSubmit} className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-[11px] font-medium text-slate-300">6-Digit Verification Code</label>
                <span className={`text-[10px] font-mono ${countdown < 60 ? 'text-rose-400' : 'text-emerald-400'}`}>
                  Time: {formatTime(countdown)}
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
                className="w-full text-center py-3 bg-slate-950 border border-emerald-500/40 rounded-xl text-xl font-mono font-bold tracking-[0.5em] text-emerald-300 placeholder:text-slate-700 focus:outline-none focus:border-emerald-400 transition"
              />
            </div>

            <button
              type="submit"
              disabled={isLoading || otpCode.length !== 6 || countdown === 0}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 transition cursor-pointer disabled:opacity-50"
            >
              {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <>Verify & Continue <ArrowRight className="w-3.5 h-3.5" /></>}
            </button>

            <div className="flex items-center justify-between pt-2 text-xs">
              <button
                type="button"
                onClick={() => { setStep('CREDENTIALS'); setOtpCode(''); setError(null); }}
                className="text-slate-400 hover:text-slate-200 flex items-center gap-1 transition cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

