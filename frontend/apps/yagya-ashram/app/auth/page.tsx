'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Yagya Ashram Sovereign Portal — Universal Authentication & SSO
 */

import React, { useState } from 'react';
import Link from 'next/link';
import { Flame, Lock, Mail, User, ArrowRight, ShieldCheck, Phone, Eye, EyeOff } from 'lucide-react';
import { toHindiDigits } from '@/lib/panchang-calc';

/** The shared session keys every NASVEN portal reads. The API also sets the
 *  `.nasven.com` cookie, but this portal lives on yagyaashram.com, so it keeps
 *  the same Bearer token locally instead of pretending the cookie covers it. */
function storeSession(tokens?: { accessToken?: string; refreshToken?: string } | null) {
  if (typeof window === 'undefined' || !tokens?.accessToken) return;
  window.localStorage.setItem('nasven_access_token', tokens.accessToken);
  if (tokens.refreshToken) {
    window.localStorage.setItem('nasven_refresh_token', tokens.refreshToken);
  }
}

export default function AuthPage() {
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  // 2FA and email verification are each a second step of the same central
  // flow, not separate systems.
  const [step, setStep] = useState<'credentials' | 'two-factor' | 'verify-email'>('credentials');
  const [twoFactorToken, setTwoFactorToken] = useState('');
  const [otp, setOtp] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    const endpoint = isRegister ? '/api/v1/auth/register' : '/api/v1/auth/login';
    const body = isRegister ? { email, password, fullName, phone } : { email, password };

    try {
      const res = await fetch(`https://api.nasven.com${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(body),
      });
      const data = await res.json();
      setLoading(false);

      if (data.success && data.data?.requiresEmailVerification) {
        setOtp('');
        setStep('verify-email');
        setMessage({
          ok: true,
          text: data.data?.devOtp
            ? `आपके ईमेल पर 6 अंकों का सत्यापन कोड भेजा गया है। (डेवलपमेंट कोड: ${data.data.devOtp})`
            : 'आपके ईमेल पर 6 अंकों का सत्यापन कोड भेजा गया है।',
        });
        return;
      }

      if (data.success && data.data?.requiresTwoFactor) {
        setTwoFactorToken(data.data.twoFactorToken || '');
        setOtp('');
        setStep('two-factor');
        setMessage({
          ok: true,
          text: 'इस खाते पर दो-चरणीय सुरक्षा चालू है। ईमेल पर भेजा गया 6 अंकों का कोड दर्ज करें।',
        });
        return;
      }

      if (data.success) {
        storeSession(data.data?.tokens);
        setMessage({
          ok: true,
          text: `स्वागत है, ${data.data?.user?.fullName || 'यजमान'} जी! आप सफलतापूर्वक प्रमाणित हो चुके हैं।`,
        });
      } else {
        setMessage({ ok: false, text: data.error?.message || 'प्रमाणीकरण विफल रहा। कृपया पुनः प्रयास करें।' });
      }
    } catch {
      setLoading(false);
      setMessage({ ok: false, text: 'गेटवे से संपर्क स्थापित नहीं हो सका। कृपया इंटरनेट जांचें।' });
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(otp.trim())) {
      setMessage({ ok: false, text: 'कृपया 6 अंकों का कोड दर्ज करें।' });
      return;
    }
    setLoading(true);
    setMessage(null);

    if (step === 'verify-email') {
      try {
        const res = await fetch('https://api.nasven.com/api/v1/auth/verify-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ email, otp: otp.trim() }),
        });
        const data = await res.json();
        if (!data.success) {
          setLoading(false);
          setMessage({ ok: false, text: data.error?.message || 'कोड गलत या समय-समाप्त है।' });
          return;
        }
        // Verified means "may log in", not "is logged in": sign in with the
        // password the person just chose, so the next click is not a detour.
        const loginRes = await fetch('https://api.nasven.com/api/v1/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ email, password }),
        });
        const loginData = await loginRes.json();
        setLoading(false);
        setStep('credentials');
        setIsRegister(false);
        setOtp('');
        if (loginData.success && loginData.data?.tokens?.accessToken) {
          storeSession(loginData.data.tokens);
          setMessage({
            ok: true,
            text: `ईमेल सत्यापित! स्वागत है, ${loginData.data?.user?.fullName || 'यजमान'} जी।`,
          });
        } else {
          setMessage({ ok: true, text: 'ईमेल सत्यापित! अब कृपया लॉगिन कीजिए।' });
        }
      } catch {
        setLoading(false);
        setMessage({ ok: false, text: 'गेटवे से संपर्क स्थापित नहीं हो सका। कृपया इंटरनेट जांचें।' });
      }
      return;
    }

    try {
      const res = await fetch('https://api.nasven.com/api/v1/auth/2fa/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ twoFactorToken, code: otp.trim() }),
      });
      const data = await res.json();
      setLoading(false);
      if (data.success && data.data?.tokens?.accessToken) {
        storeSession(data.data.tokens);
        setMessage({
          ok: true,
          text: `स्वागत है, ${data.data?.user?.fullName || 'यजमान'} जी! आप सफलतापूर्वक प्रमाणित हो चुके हैं।`,
        });
        setStep('credentials');
        setOtp('');
        return;
      }
      setMessage({ ok: false, text: 'कोड गलत या समय-समाप्त है। कृपया नया कोड माँगें।' });
    } catch {
      setLoading(false);
      setMessage({ ok: false, text: 'गेटवे से संपर्क स्थापित नहीं हो सका। कृपया इंटरनेट जांचें।' });
    }
  };

  const handleResendOtp = async () => {
    setLoading(true);
    setMessage(null);
    try {
      const res = await fetch(
        step === 'verify-email'
          ? 'https://api.nasven.com/api/v1/auth/verify-email/resend'
          : 'https://api.nasven.com/api/v1/auth/2fa/resend',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify(step === 'verify-email' ? { email } : { twoFactorToken }),
        },
      );
      const data = await res.json();
      setLoading(false);
      setMessage(
        data.success
          ? { ok: true, text: 'नया कोड आपके ईमेल पर भेज दिया गया है।' }
          : { ok: false, text: data.error?.message || 'नया कोड नहीं भेजा जा सका।' },
      );
    } catch {
      setLoading(false);
      setMessage({ ok: false, text: 'गेटवे से संपर्क स्थापित नहीं हो सका। कृपया इंटरनेट जांचें।' });
    }
  };

  const inputCls = 'w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-xs text-slate-100 placeholder:text-slate-600 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 transition';

  return (
    <div className="min-h-screen bg-[#080c16] text-slate-100 flex flex-col justify-between font-sans selection:bg-amber-500 selection:text-black">
      {/* Mini Header */}
      <header className="p-6 border-b border-slate-900 flex items-center justify-between max-w-7xl mx-auto w-full">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-orange-600/20 border border-orange-500/40 flex items-center justify-center text-orange-400">
            <Flame className="w-5 h-5" />
          </div>
          <span className="font-serif text-xl font-bold text-white tracking-wide">यज्ञ आश्रम</span>
        </Link>
        <Link href="/" className="text-xs text-slate-400 hover:text-amber-400 transition">
          ← आश्रम मुख्य पृष्ठ पर लौटें
        </Link>
      </header>

      {/* Main Auth Card */}
      <main className="flex items-center justify-center p-4 my-8">
        <div className="w-full max-w-md rounded-3xl bg-[#090e1c] border border-amber-500/30 p-8 shadow-2xl relative overflow-hidden">
          <div className="text-center mb-6">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-semibold mb-2">
              <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
              <span>NASVEN यूनिवर्सल सिंगल-साइन-ऑन</span>
            </div>
            <h2 className="font-serif text-2xl font-bold text-white">
              {isRegister ? 'नया यजमान पंजीकरण' : 'यज्ञ आश्रम सदस्य प्रवेश'}
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              {isRegister
                ? 'आश्रम के आध्यात्मिक व सेवा परिवार से जुड़ें'
                : 'अपने खाते द्वारा संकल्प एवं अनुष्ठान विवरण देखें'}
            </p>
          </div>

          {message && (
            <div
              className={`p-3 rounded-xl border text-xs mb-4 text-center ${
                message.ok
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
              }`}
            >
              {message.text}
            </div>
          )}

          {step === 'credentials' ? (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {isRegister && (
              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">पूरा नाम *</label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="उदा. आचार्य धीरेंद्र त्रिपाठी"
                    autoComplete="name"
                    className={`pl-10 ${inputCls}`}
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-medium text-slate-300 mb-1">ईमेल पता *</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="उदा. devotee@yagyaashram.com"
                  autoComplete="email"
                  className={`pl-10 ${inputCls}`}
                />
              </div>
            </div>

            {isRegister && (
              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">मोबाइल नंबर (WhatsApp)</label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    autoComplete="tel"
                    className={`pl-10 ${inputCls}`}
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-medium text-slate-300 mb-1">पासवर्ड *</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                <input
                  required
                  type={showPassword ? 'text' : 'password'}
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                  className={`pl-10 pr-10 ${inputCls}`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'पासवर्ड छिपाएँ' : 'पासवर्ड दिखाएँ'}
                  className="absolute right-2.5 top-2 p-1 text-slate-500 hover:text-amber-400 transition"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-orange-600 via-amber-500 to-amber-400 hover:from-orange-500 hover:to-amber-300 text-black font-bold text-xs uppercase tracking-wider transition cursor-pointer disabled:opacity-50 mt-4 flex items-center justify-center gap-1.5"
            >
              <span>{loading ? 'प्रमाणीकरण हो रहा है...' : isRegister ? 'खाता बनाएँ' : 'प्रवेश करें'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">6 अंकों का कोड *</label>
                <div className="relative">
                  <ShieldCheck className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                  <input
                    required
                    inputMode="numeric"
                    maxLength={6}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                    placeholder="______"
                    autoComplete="one-time-code"
                    className={`pl-10 tracking-[0.4em] font-mono ${inputCls}`}
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || otp.trim().length !== 6}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-orange-600 via-amber-500 to-amber-400 hover:from-orange-500 hover:to-amber-300 text-black font-bold text-xs uppercase tracking-wider transition cursor-pointer disabled:opacity-50 mt-4 flex items-center justify-center gap-1.5"
              >
                <span>{loading ? 'सत्यापन हो रहा है...' : 'कोड सत्यापित करें'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="flex items-center justify-between pt-1 text-[11px]">
                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={loading}
                  className="text-amber-400 hover:text-amber-300 transition cursor-pointer disabled:opacity-50"
                >
                  नया कोड भेजें
                </button>
                <button
                  type="button"
                  onClick={() => { setStep('credentials'); setOtp(''); setTwoFactorToken(''); setMessage(null); if (step === 'verify-email') setIsRegister(false); }}
                  className="text-slate-400 hover:text-slate-300 transition cursor-pointer"
                >
                  दूसरे खाते से लॉगिन करें
                </button>
              </div>
            </form>
          )}

          {step === 'credentials' && (
          <div className="pt-5 mt-5 border-t border-slate-800 text-center">
            <button
              onClick={() => { setIsRegister(!isRegister); setMessage(null); }}
              className="text-xs text-amber-400 hover:text-amber-300 transition cursor-pointer font-semibold"
            >
              {isRegister ? 'पहले से खाता है? यहाँ लॉग इन करें' : 'नया यजमान खाता बनाना चाहते हैं? यहाँ क्लिक करें'}
            </button>
          </div>
          )}
        </div>
      </main>

      {/* Mini Footer */}
      <footer className="p-4 border-t border-slate-900 text-center text-[10px] text-slate-500">
        © {toHindiDigits(new Date().getFullYear())} यज्ञ आश्रम • नवसङ्गणकः मल्टीवेंचर्स (ओपीसी) प्राइवेट लिमिटेड
      </footer>
    </div>
  );
}
