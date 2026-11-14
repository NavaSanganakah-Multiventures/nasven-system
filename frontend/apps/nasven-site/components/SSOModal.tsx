'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  X, 
  Lock, 
  Mail, 
  ShieldCheck, 
  ArrowRight, 
  KeyRound, 
  CheckCircle2, 
  Sparkles,
  Layers,
  ExternalLink,
  Loader2
} from 'lucide-react';
import { PUBLIC_API, apiErrorMessage } from '@/lib/public-api';

interface SSOModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function SSOModal({ isOpen, onClose }: SSOModalProps) {
  const [authMethod, setAuthMethod] = useState<'otp' | 'oauth'>('otp');
  const [email, setEmail] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState(['', '', '', '', '', '']);
  const [isSending, setIsSending] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [authSuccess, setAuthSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [verifiedEmail, setVerifiedEmail] = useState('');
  const [sessionToken, setSessionToken] = useState('');
  const [resendIn, setResendIn] = useState(0);
  const [cooldownNonce, setCooldownNonce] = useState(0);
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    if (!otpSent) return;
    setResendIn(30);
    const timer = setInterval(() => {
      setResendIn((seconds) => Math.max(0, seconds - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [otpSent, cooldownNonce]);

  if (!isOpen) return null;

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = email.trim().toLowerCase();
    if (!normalized) return;
    setIsSending(true);
    setErrorMsg('');
    try {
      const res = await fetch(PUBLIC_API.otpSend, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: normalized }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(apiErrorMessage(data, 'Unable to dispatch the code.'));
      setEmail(normalized);
      setOtpCode(['', '', '', '', '', '']);
      setOtpSent(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to dispatch the code.');
    } finally {
      setIsSending(false);
    }
  };

  const handleResendOtp = async () => {
    if (resendIn > 0 || isSending) return;
    setIsSending(true);
    setErrorMsg('');
    try {
      const res = await fetch(PUBLIC_API.otpSend, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(apiErrorMessage(data, 'Unable to dispatch the code.'));
      setOtpCode(['', '', '', '', '', '']);
      setCooldownNonce((n) => n + 1);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to dispatch the code.');
    } finally {
      setIsSending(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = otpCode.join('');
    if (code.length !== 6) {
      setErrorMsg('Enter the 6-digit code.');
      return;
    }
    setIsVerifying(true);
    setErrorMsg('');
    try {
      const res = await fetch(PUBLIC_API.otpVerify, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase(), otp: code }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setOtpCode(['', '', '', '', '', '']);
        throw new Error(apiErrorMessage(data, 'Verification failed.'));
      }
      setVerifiedEmail(data.user?.email || email);
      setSessionToken(data.token || '');
      if (typeof window !== 'undefined' && data.token) {
        window.localStorage.setItem('nasven_session', data.token);
      }
      setAuthSuccess(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setIsVerifying(false);
    }
  };

  const handleOtpChange = (index: number, value: string) => {
    const digit = value.replace(/\D/g, '').slice(-1);
    setOtpCode((prev) => {
      const next = [...prev];
      next[index] = digit;
      return next;
    });
    if (digit && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpCode[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleReset = () => {
    setEmail('');
    setOtpSent(false);
    setOtpCode(['', '', '', '', '', '']);
    setIsSending(false);
    setIsVerifying(false);
    setAuthSuccess(false);
    setErrorMsg('');
    setVerifiedEmail('');
    setSessionToken('');
    setResendIn(0);
    setCooldownNonce(0);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-md">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        className="relative w-full max-w-lg rounded-2xl bg-gradient-to-b from-slate-900 to-[#070c17] border border-slate-750 p-6 sm:p-8 shadow-2xl text-slate-100 overflow-hidden"
      >
        {/* Glow Accent */}
        <div className="absolute -top-20 -right-20 w-44 h-44 bg-cyan-500/20 blur-3xl rounded-full pointer-events-none" />

        {/* Header */}
        <div className="flex items-center justify-between pb-5 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <span>Nasven SSO Portal</span>
                <span className="text-[10px] font-mono uppercase bg-cyan-500/20 text-cyan-300 px-1.5 py-0.5 rounded">
                  Unified ID
                </span>
              </h3>
              <p className="text-xs text-slate-400">
                Unit of <span className="whitespace-nowrap font-medium text-cyan-300">NavaSanganakah Multiventures (OPC) Private Limited</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleReset}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body Content */}
        <div className="py-6">
          {authSuccess ? (
            <div className="text-center py-6">
              <div className="w-14 h-14 mx-auto rounded-full bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 mb-3">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h4 className="text-xl font-bold text-white">Cryptographic Session Verified</h4>
              <p className="mt-2 text-xs sm:text-sm text-slate-300 max-w-sm mx-auto">
                Authorized for universal single sign-on across all 4 Nasven Ecosystem Platforms (Education, Cloud, Social, AI).
              </p>

              <div className="mt-6 p-3 rounded-xl bg-slate-950/80 border border-slate-800 text-left text-xs font-mono space-y-1">
                <div className="text-cyan-400 break-all">IDENTITY: {verifiedEmail}</div>
                <div className="text-slate-400 break-all">SESSION: {sessionToken ? sessionToken.slice(0, 24) + '…' : '—'}</div>
                <div className="text-emerald-400">STATUS: VALIDATED AT EDGE</div>
              </div>

              <button
                type="button"
                onClick={handleReset}
                className="mt-6 w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold transition-all cursor-pointer"
              >
                Return to Hub
              </button>
            </div>
          ) : (
            <div>
              {/* Method Switcher Tabs */}
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-950/70 border border-slate-850 mb-6">
                <button
                  type="button"
                  onClick={() => { setAuthMethod('otp'); setErrorMsg(''); }}
                  className={`py-2 text-xs font-medium rounded-lg transition-all cursor-pointer ${
                    authMethod === 'otp'
                      ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/40 shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Custom Email OTP (Edge)
                </button>
                <button
                  type="button"
                  onClick={() => { setAuthMethod('oauth'); setErrorMsg(''); }}
                  className={`py-2 text-xs font-medium rounded-lg transition-all cursor-pointer ${
                    authMethod === 'oauth'
                      ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/40 shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Enterprise Social OAuth
                </button>
              </div>

              {authMethod === 'otp' ? (
                <div>
                  {!otpSent ? (
                    <form onSubmit={handleSendOtp} className="space-y-4">
                      <div>
                        <label className="block text-xs font-mono text-slate-300 mb-1.5 uppercase">
                          Corporate or Student Email
                        </label>
                        <div className="relative">
                          <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                          <input
                            type="email"
                            required
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="user@nasven.org or name@domain.com"
                            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-950/90 border border-slate-800 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 text-sm text-white placeholder-slate-500 outline-none"
                          />
                        </div>
                        <p className="mt-1.5 text-[11px] text-slate-400">
                          Dispatched via Cloudflare Email Service with cryptographic verification.
                        </p>
                      </div>

                      {errorMsg && (
                        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-xs">
                          {errorMsg}
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={isSending}
                        className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-600 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 disabled:opacity-60 disabled:cursor-not-allowed text-white font-medium text-sm shadow-lg shadow-cyan-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {isSending ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Dispatching Secure Code…</span>
                          </>
                        ) : (
                          <>
                            <span>Dispatch Secure Login Code</span>
                            <ArrowRight className="w-4 h-4" />
                          </>
                        )}
                      </button>
                    </form>
                  ) : (
                    <form onSubmit={handleVerifyOtp} className="space-y-4">
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="text-xs font-mono text-slate-300 uppercase">
                            Enter 6-Digit Edge OTP
                          </label>
                          <button
                            type="button"
                            onClick={() => { setOtpSent(false); setErrorMsg(''); }}
                            className="text-[11px] text-cyan-400 hover:underline cursor-pointer"
                          >
                            Change Email
                          </button>
                        </div>
                        <p className="text-xs text-slate-400 mb-3">
                          Code dispatched to <span className="text-cyan-300 font-mono">{email}</span>
                        </p>
                        
                        <div className="flex justify-between gap-2">
                          {otpCode.map((digit, index) => (
                            <input
                              key={index}
                              id={`otp-input-${index}`}
                              ref={(el) => { otpRefs.current[index] = el; }}
                              type="text"
                              inputMode="numeric"
                              autoComplete={index === 0 ? 'one-time-code' : 'off'}
                              maxLength={1}
                              value={digit}
                              onChange={(e) => handleOtpChange(index, e.target.value)}
                              onKeyDown={(e) => handleOtpKeyDown(index, e)}
                              className="w-11 h-12 text-center rounded-xl bg-slate-950 border border-slate-800 focus:border-cyan-500 text-lg font-bold font-mono text-white outline-none"
                            />
                          ))}
                        </div>
                      </div>

                      {errorMsg && (
                        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-xs">
                          {errorMsg}
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={isVerifying}
                        className="w-full py-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-60 disabled:cursor-not-allowed text-slate-950 font-bold text-sm shadow-lg shadow-cyan-500/25 transition-all flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {isVerifying ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Verifying Cryptographic Hash…</span>
                          </>
                        ) : (
                          <>
                            <ShieldCheck className="w-4 h-4" />
                            <span>Validate &amp; Enter Central Hub</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={handleResendOtp}
                        disabled={resendIn > 0 || isSending}
                        className="w-full text-xs text-slate-500 hover:text-slate-300 disabled:cursor-not-allowed disabled:opacity-60 transition-colors cursor-pointer"
                      >
                        {resendIn > 0 ? 'Resend code in ' + resendIn + 's' : 'Resend code'}
                      </button>
                    </form>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-xs text-slate-400 mb-2">
                    Federated identity provider login via Enterprise Social OAuth gateways:
                  </p>
                  <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-400 flex items-start gap-2">
                    <ShieldCheck className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                    <span>Google Workspace and GitHub Enterprise federations are being provisioned. Use Email OTP for now.</span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer info */}
        <div className="pt-4 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400">
          <span className="flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" />
            256-bit TLS Guaranteed
          </span>
          <span className="font-mono text-cyan-300">
            <span className="whitespace-nowrap">NavaSanganakah Multiventures (OPC) Private Limited</span>
          </span>
        </div>
      </motion.div>
    </div>
  );
}