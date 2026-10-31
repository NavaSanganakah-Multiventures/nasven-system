'use client';

import React, { useState } from 'react';
import { Mail, Lock, User, ArrowRight, Loader2 } from 'lucide-react';

interface StudentRegisterFormProps {
  isLoading: boolean;
  onError: (msg: string) => void;
  onLoading: (v: boolean) => void;
  onSubmit: (data: { fullName: string; email: string; password: string }) => Promise<void>;
}

/** साधक (Student) self-registration form — existing authAPI.signup flow */
export function StudentRegisterForm({ isLoading, onError, onLoading, onSubmit }: StudentRegisterFormProps) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    onError('');
    onLoading(true);
    try {
      await onSubmit({ fullName, email, password });
    } catch {
      onError('An error occurred during registration. Please try again.');
    } finally {
      onLoading(false);
    }
  };

  const inputCls =
    'w-full bg-slate-950 border border-slate-800 rounded-xl py-2.5 pl-10 pr-4 text-sm focus:outline-none focus:border-amber-500/50 focus:ring-1 focus:ring-amber-500/50 transition-all text-slate-200 placeholder:text-slate-600';

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="space-y-1.5">
        <label className="text-xs font-medium text-slate-300 ml-1">Full Name</label>
        <div className="relative">
          <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className={inputCls}
            placeholder="Aryabhata"
            required
          />
        </div>
      </div>
      <div className="space-y-1.5">
        <label className="text-xs font-medium text-slate-300 ml-1">Email Address</label>
        <div className="relative">
          <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputCls}
            placeholder="vedic@student.com"
            required
          />
        </div>
      </div>
      <div className="space-y-1.5">
        <label className="text-xs font-medium text-slate-300 ml-1">Password</label>
        <div className="relative">
          <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputCls}
            placeholder="Create a strong password"
            required
            minLength={8}
          />
        </div>
        <p className="text-[10px] text-slate-500 ml-1">Must be at least 8 characters long.</p>
      </div>
      <SubmitButton isLoading={isLoading} label="Create Account" />
    </form>
  );
}

export function SubmitButton({ isLoading, label }: { isLoading: boolean; label: string }) {
  return (
    <button
      type="submit"
      disabled={isLoading}
      className="w-full mt-6 px-4 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 text-slate-950 font-bold text-sm flex justify-center items-center space-x-2 transition shadow-lg shadow-amber-500/20 disabled:opacity-50"
    >
      {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
      <span>{label}</span>
    </button>
  );
}