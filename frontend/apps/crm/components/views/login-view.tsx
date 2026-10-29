'use client';

import React, { useState } from 'react';
import { Lock, Mail, ShieldCheck, ArrowRight, Building2 } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';

export function LoginView() {
  const { login, isLoading } = useAuth();
  const [email, setEmail] = useState('acharya@nasven.com');
  const [password, setPassword] = useState('SecurePassword#2026');
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    try {
      const ok = await login(email, password);
      if (!ok) {
        setErrorMsg('Invalid corporate credentials');
      }
    } catch {
      setErrorMsg('Login failed. Please check your credentials.');
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 bg-neutral-950 text-neutral-100 select-none">
      <div className="w-full max-w-md rounded-2xl border border-neutral-800 bg-neutral-900/90 p-8 shadow-2xl backdrop-blur-md">
        {/* Company Header */}
        <div className="text-center mb-8">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-sky-600 to-indigo-600 flex items-center justify-center text-white font-bold text-xl mx-auto mb-3 shadow-lg">
            N
          </div>
          <h1 className="text-xl font-bold tracking-tight text-white">
            NASVEN CRM
          </h1>
          <p className="text-xs text-neutral-400 mt-1">
            NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED
          </p>
          <div className="mt-2 text-[10px] text-neutral-500 font-mono">
            CIN: U62011MP2026OPC087708 · Central VPS Gateway
          </div>
        </div>

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-950/40 border border-red-800/60 text-red-400">
              {errorMsg}
            </div>
          )}

          <div>
            <label className="block text-neutral-300 font-medium mb-1.5">
              Corporate Email Address
            </label>
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg border border-neutral-700 bg-neutral-800/80 focus-within:border-sky-500 transition-colors">
              <Mail className="w-4 h-4 text-neutral-400 shrink-0" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="acharya@nasven.com"
                className="w-full bg-transparent outline-none text-white font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-neutral-300 font-medium mb-1.5">
              Password
            </label>
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg border border-neutral-700 bg-neutral-800/80 focus-within:border-sky-500 transition-colors">
              <Lock className="w-4 h-4 text-neutral-400 shrink-0" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full bg-transparent outline-none text-white font-mono"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full mt-2 py-2.5 px-4 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-semibold flex items-center justify-center gap-2 shadow-sm transition-colors disabled:opacity-50"
          >
            <span>{isLoading ? 'Authenticating...' : 'Sign In to NASVEN CRM'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        {/* Corporate Trust Markers */}
        <div className="mt-8 pt-4 border-t border-neutral-800 text-[11px] text-neutral-500 flex flex-col items-center gap-1">
          <div className="flex items-center gap-1.5 text-neutral-400">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>Dedicated Linux VPS · 15-min Stateless JWT Token</span>
          </div>
          <div>Biaora & Rajgarh, Madhya Pradesh, India</div>
        </div>
      </div>
    </div>
  );
}
