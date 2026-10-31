'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/components/AuthProvider';
import { orgAPI } from '@/lib/api-orgs';
import { Sparkles } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { StudentRegisterForm } from '@/components/StudentRegisterForm';
import { OrgRegisterForm, OrgFormResult } from '@/components/OrgRegisterForm';

export default function RegisterPage() {
  const [tab, setTab] = useState<'student' | 'org'>('student');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { signup, isAuthenticated, loading: authLoading } = useAuth();
  const router = useRouter();

  // ?mode=org — direct "संस्था बनाएँ" entry (org switcher / my-orgs link)
  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.search.includes('mode=org')) setTab('org');
  }, []);

  const handleStudentSubmit = async (data: { fullName: string; email: string; password: string }) => {
    const res = await signup(data);
    if (!res?.success) setError(res?.message || 'An error occurred during registration. Please try again.');
  };

  /**
   * ENTERPRISE IDENTITY MODEL:
   * 1. Logged-in user → seedha /auth/create-org (naya org + OWNER membership)
   * 2. Naya user → pehle student account, phir /auth/create-org
   * Account hamesha pehle; org sirf logged-in account se.
   */
  const handleOrgSubmit = async (data: OrgFormResult) => {
    if (!isAuthenticated && data.accountEmail && data.accountPassword) {
      const accRes = await signup({
        fullName: data.accountName || data.accountEmail,
        email: data.accountEmail,
        password: data.accountPassword,
      });
      if (!accRes?.success) {
        setError(accRes?.message || 'खाता बनाने में त्रुटि हुई।');
        return;
      }
    }
    const res = await orgAPI.createOrg({
      name: data.name,
      orgType: data.orgType,
      contactEmail: data.contactEmail,
      contactPhone: data.contactPhone,
    });
    if (res?.success) {
      router.push('/dashboard');
    } else {
      setError(res?.message || 'संस्था पंजीकरण विफल रहा। कृपया पुनः प्रयास करें।');
    }
  };

  return (
    <div className="min-h-screen bg-[#060913] text-slate-100 flex flex-col justify-center items-center p-4 selection:bg-amber-500 selection:text-slate-950">
      <div className="absolute top-8 left-8">
        <Link href="/" className="flex items-center space-x-2 opacity-80 hover:opacity-100 transition">
          <div className="w-8 h-8 rounded-md bg-amber-500/20 flex items-center justify-center text-amber-400 font-serif font-bold text-sm border border-amber-500/30">
            आ
          </div>
          <span className="font-serif font-bold tracking-wider text-slate-200">NASVEN</span>
        </Link>
      </div>

      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/25 text-amber-300 text-xs font-medium mb-4">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>आरम्भः</span>
          </div>
          <h1 className="text-3xl font-extrabold text-slate-100 font-serif mb-2">Create Account</h1>
          <p className="text-slate-400 text-sm">Adityanveshan Swadhyaya Vedika me aapka swagat hai.</p>
        </div>

        {/* Mode Tabs */}
        <div className="grid grid-cols-2 gap-2 mb-4">
          <button
            onClick={() => setTab('student')}
            className={`py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer border ${
              tab === 'student'
                ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                : 'bg-slate-900/60 text-slate-400 border-slate-800 hover:text-slate-200'
            }`}
          >
            🎓 साधक बनें (Student)
          </button>
          <button
            onClick={() => setTab('org')}
            className={`py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer border ${
              tab === 'org'
                ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                : 'bg-slate-900/60 text-slate-400 border-slate-800 hover:text-slate-200'
            }`}
          >
            🏛️ संस्था बनाएँ (School/Gurukul)
          </button>
        </div>

        <div className="bg-slate-900/50 border border-slate-800/80 rounded-2xl p-6 sm:p-8 backdrop-blur-xl shadow-2xl">
          {error && (
            <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-sm p-3 rounded-lg mb-6 text-center">
              {error}
            </div>
          )}

          {tab === 'student' ? (
            <StudentRegisterForm
              isLoading={isLoading}
              onError={setError}
              onLoading={setIsLoading}
              onSubmit={handleStudentSubmit}
            />
          ) : (
            <OrgRegisterForm
              isLoading={isLoading}
              isLoggedIn={isAuthenticated && !authLoading}
              onError={setError}
              onLoading={setIsLoading}
              onSubmit={handleOrgSubmit}
            />
          )}

          <div className="mt-6 text-center text-xs text-slate-400">
            Already have an account?{' '}
            <Link href="/login" className="text-amber-400 font-medium hover:underline">
              Sign in
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}