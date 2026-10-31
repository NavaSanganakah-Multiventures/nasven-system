'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, Crown, Sparkles, Loader2, ArrowLeft } from 'lucide-react';
import { subscriptionAPI, PlanRow, EntitlementsData } from '@/lib/api-plans';
import { useAuth } from '@/components/AuthProvider';
import { useRouter } from 'next/navigation';

function fmtPrice(n: number, currency: string) {
  if (n === 0) return 'निःशुल्क';
  return `₹${n.toLocaleString('en-IN')}/${currency === 'INR' ? 'माह' : currency}`;
}

function quotaText(v: number) {
  return v === -1 ? 'असीमित' : String(v);
}

const PLAN_FEATURES: Record<string, string[]> = {
  'lms-community-free': ['2 पाठ्यक्रम', '50 छात्र', '2 सदस्य', 'सामुदायिक सहायता'],
  'lms-gurukul-pro': ['असीमित पाठ्यक्रम', '500 छात्र', '10 सदस्य', 'लाइव कक्षाएँ', 'गेमिफिकेशन'],
  'lms-school-enterprise': ['असीमित पाठ्यक्रम', 'असीमित छात्र', '50 सदस्य', 'School ERP पूर्ण', 'TC प्रमाणपत्र', 'प्राथमिकता सहायता'],
  'plan_nasven_all_in_one_master': ['सब कुछ असीमित', 'सभी मॉड्यूल (LMS+CRM+Books)', 'व्हाइट-लेबल', 'समर्पित सहायता'],
};

export default function PlansPage() {
  const [plans, setPlans] = useState<PlanRow[]>([]);
  const [entitlements, setEntitlements] = useState<EntitlementsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [busySlug, setBusySlug] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const { isAuthenticated, loading: authLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!authLoading && !isAuthenticated) router.push('/login?next=/plans');
  }, [isAuthenticated, authLoading, router]);

  useEffect(() => {
    let ignore = false;
    (async () => {
      const [pRes, eRes] = await Promise.all([subscriptionAPI.getPlans(), subscriptionAPI.getEntitlements()]);
      if (ignore) return;
      if (pRes.success && pRes.data) setPlans(pRes.data);
      if (eRes.success && eRes.data) setEntitlements(eRes.data);
      setLoading(false);
    })();
    return () => {
      ignore = true;
    };
  }, []);

  const handleSubscribe = async (slug: string, name: string) => {
    setBusySlug(slug);
    const res = await subscriptionAPI.subscribe(slug);
    setBusySlug(null);
    if (res.success) {
      setMessage(`"${name}" प्लान सक्रिय हो गया! 🎉`);
      const eRes = await subscriptionAPI.getEntitlements();
      if (eRes.success && eRes.data) setEntitlements(eRes.data);
    } else {
      setMessage(res.message || 'सब्सक्रिप्शन विफल रहा।');
    }
  };

  if (loading || authLoading) {
    return (
      <div className="min-h-screen bg-[#060913] text-slate-100 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-amber-500/30 border-t-amber-500 rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#060913] text-slate-100 p-4 sm:p-8 selection:bg-amber-500 selection:text-slate-950">
      <div className="max-w-6xl mx-auto space-y-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-extrabold text-slate-100 font-serif flex items-center gap-2">
              <Crown className="w-6 h-6 text-amber-400" /> योजनाएँ (Plans)
            </h1>
            <p className="text-sm text-slate-400 mt-1">अपनी संस्था के अनुरूप प्लान चुनें — कभी भी अपग्रेड करें।</p>
          </div>
          <Link href="/dashboard" className="text-xs text-amber-400 hover:underline inline-flex items-center gap-1">
            <ArrowLeft className="w-3.5 h-3.5" /> Dashboard
          </Link>
        </div>

        {message && (
          <div className="px-4 py-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-200 text-xs">{message}</div>
        )}

        {entitlements && (
          <div className="p-5 rounded-2xl bg-slate-900/60 border border-amber-500/30 space-y-3">
            <h2 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400" /> आपका वर्तमान प्लान: <span className="text-amber-300">{entitlements.planName}</span>
            </h2>
            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <p className="text-slate-400">पाठ्यक्रम उपयोग</p>
                <p className="font-mono text-slate-100">
                  {entitlements.quotas.courses.used} / {quotaText(entitlements.quotas.courses.max)}
                </p>
              </div>
              <div>
                <p className="text-slate-400">छात्र उपयोग</p>
                <p className="font-mono text-slate-100">
                  {entitlements.quotas.students.used} / {quotaText(entitlements.quotas.students.max)}
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {plans.map((p) => {
            const isCurrent = entitlements?.planSlug === p.slug;
            const features = PLAN_FEATURES[p.slug] || Object.entries(p.features || {})
              .filter(([, v]) => Boolean(v))
              .map(([k]) => k);
            return (
              <div
                key={p.plan_id}
                className={`relative p-6 rounded-2xl border flex flex-col ${
                  isCurrent ? 'bg-amber-500/5 border-amber-500/50' : 'bg-slate-900/60 border-slate-800'
                }`}
              >
                {isCurrent && (
                  <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-amber-500 text-slate-950 text-[10px] font-bold">
                    वर्तमान प्लान
                  </span>
                )}
                <h3 className="text-base font-bold text-slate-100">{p.name}</h3>
                <p className="text-xl font-extrabold text-amber-400 mt-2 font-mono">{fmtPrice(p.price_monthly, p.currency)}</p>
                {p.description && <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">{p.description}</p>}
                <ul className="mt-4 space-y-1.5 flex-1">
                  {features.map((f) => (
                    <li key={f} className="text-[11px] text-slate-300 flex items-start gap-1.5">
                      <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" /> {f}
                    </li>
                  ))}
                </ul>
                {!isCurrent && (
                  <button
                    onClick={() => handleSubscribe(p.slug, p.name)}
                    disabled={busySlug === p.slug}
                    className="mt-5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 text-slate-950 font-bold text-xs transition shadow-lg shadow-amber-500/20 cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
                  >
                    {busySlug === p.slug ? <Loader2 className="w-4 h-4 animate-spin" /> : <Crown className="w-4 h-4" />}
                    {p.price_monthly === 0 ? 'शुरू करें' : 'अपग्रेड करें'}
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <p className="text-center text-[11px] text-slate-500">
          भुगतान गेटवे शीघ्र ही जुड़ेगा — अभी सब्सक्रिप्शन सक्रिय होकर invoice रिकॉर्ड होता है।
        </p>
      </div>
    </div>
  );
}