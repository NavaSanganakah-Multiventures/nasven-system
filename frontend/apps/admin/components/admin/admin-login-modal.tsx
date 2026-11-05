'use client';

import React, { useState } from 'react';
import { Shield, ArrowRight, Lock, Mail } from 'lucide-react';
import { adminApi } from '@/lib/admin-api';

interface AdminLoginModalProps {
  onSuccess: (token: string, user: any, refreshToken?: string) => void;
}

export function AdminLoginModal({ onSuccess }: AdminLoginModalProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      const res = await adminApi.login(email.trim(), password);
      if (res.success && res.data?.tokens?.accessToken) {
        const user = res.data.user;

        // Strict Superadmin authorization guard (Zero Bypass)
        // Primary check: user object. Fallback: decode the JWT payload itself
        // (older backend builds omitted isSuperAdmin from the user object).
        let isSuperAdmin = user?.isSuperAdmin === true;
        if (!isSuperAdmin) {
          try {
            const token = res.data.tokens.accessToken;
            const payload = JSON.parse(atob(token.split('.')[1]));
            isSuperAdmin = payload?.isSuperAdmin === true;
          } catch {
            isSuperAdmin = false;
          }
        }
        if (!isSuperAdmin) {
          setError('पहुँच अस्वीकृत: यह खाता सिस्टम ओनर (Superadmin) नहीं है। केवल अधिकृत सुपरएडमिन ही प्रवेश कर सकते हैं।');
          return;
        }

        onSuccess(res.data.tokens.accessToken, user, res.data.tokens?.refreshToken);
      } else {
        setError(res.error?.message || 'अमान्य सुपरएडमिन क्रेडेंशियल्स। कृपया अपनी जानकारी जाँचें।');
      }
    } catch (err: any) {
      setError(err.message || 'NASVEN कोर गेटवे से संपर्क विफल।');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
      <div className="w-full max-w-md rounded-2xl bg-[#090e1c] border border-amber-500/30 p-8 shadow-2xl relative overflow-hidden">
        {/* Decorative Top Accent */}
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600" />

        <div className="text-center space-y-3 mb-6">
          <div className="w-12 h-12 mx-auto rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 shadow-inner">
            <Shield className="w-6 h-6 text-amber-400" />
          </div>
          <h2 className="text-xl font-bold font-serif text-slate-100 tracking-tight">
            NASVEN मास्टर सुपरएडमिन कंसोल
          </h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            नवसंगणकः मल्टीवेंचर्स (ओपीसी) प्राइवेट लिमिटेड के केंद्रीय प्रबंधन पोर्टल में प्रवेश हेतु अधिकृत क्रेडेंशियल्स दर्ज करें।
          </p>
        </div>

        {error && (
          <div className="mb-5 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-[11px] font-medium text-slate-300 mb-1.5">
              Superadmin Email Address
            </label>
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
            <label className="block text-[11px] font-medium text-slate-300 mb-1.5">
              Master Password
            </label>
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
            {isLoading ? 'सत्यापन जारी है...' : 'सुरक्षित प्रवेश करें'}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </form>
      </div>
    </div>
  );
}
