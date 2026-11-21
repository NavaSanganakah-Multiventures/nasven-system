'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  ShieldCheck,
  ShieldAlert,
  Search,
  Printer,
  GraduationCap,
  Building2,
  Calendar,
  CheckCircle2,
  ArrowLeft,
  Loader2,
} from 'lucide-react';
import { verifyTransferCertificate, VerifiedTcData } from '@/lib/api-tc-verify';

function VerifyTcContent() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get('tc') || '';

  const [query, setQuery] = useState(initialQuery);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<VerifiedTcData | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  const performVerification = async (target: string) => {
    if (!target.trim()) return;
    setLoading(true);
    setErrorMsg(null);
    setResult(null);
    setHasSearched(true);

    const res = await verifyTransferCertificate(target);
    setLoading(false);
    if (res.success && res.data) {
      setResult(res.data);
    } else {
      setErrorMsg(res.message || 'प्रमाण-पत्र अमान्य है या पंजी में नहीं मिला।');
    }
  };

  useEffect(() => {
    if (initialQuery) {
      performVerification(initialQuery);
    }
  }, [initialQuery]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    performVerification(query);
  };

  return (
    <div className="min-h-screen bg-[#060913] text-slate-100 flex flex-col items-center justify-start p-4 sm:p-8 font-sans selection:bg-emerald-500 selection:text-slate-950">
      <div className="w-full max-w-2xl space-y-6">
        {/* Top Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <Link
            href="/dashboard"
            className="flex items-center space-x-1.5 text-xs text-slate-400 hover:text-slate-200 transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>डैशबोर्ड पर लौटें</span>
          </Link>
          <div className="text-[11px] text-emerald-400 font-mono flex items-center space-x-1 bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/20">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>आधिकारिक सार्वजनिक सत्यापन पोर्टल</span>
          </div>
        </div>

        {/* Hero Title */}
        <div className="text-center space-y-2">
          <div className="inline-flex p-3 rounded-2xl bg-gradient-to-br from-emerald-500/20 to-teal-500/10 border border-emerald-500/30">
            <GraduationCap className="w-8 h-8 text-emerald-400" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-100 font-serif">
            स्थानांतरण प्रमाण-पत्र सत्यापन
          </h1>
          <p className="text-xs text-slate-400 max-w-lg mx-auto">
            प्रमाण-पत्र क्रमांक (TC Number) या 64-अंकीय क्रिप्टोग्राफिक हैश दर्ज करके संस्थागत प्रमाणिकता की तत्काल पुष्टि करें।
          </p>
        </div>

        {/* Search Bar */}
        <form onSubmit={handleSubmit} className="relative">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="उदा. TC-2026-0001 अथवा क्रिप्टोग्राफिक हैश..."
            className="w-full pl-10 pr-24 py-3 rounded-xl bg-slate-900 border border-slate-800 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500 transition shadow-lg"
          />
          <Search className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-400" />
          <button
            type="submit"
            disabled={loading || !query.trim()}
            className="absolute right-2 top-2 px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition cursor-pointer disabled:opacity-50 flex items-center space-x-1"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <span>पुष्टि करें</span>}
          </button>
        </form>

        {/* Verification Success Card */}
        {result && (
          <div className="p-6 rounded-2xl bg-slate-900/90 border-2 border-emerald-500/40 shadow-2xl space-y-5 animate-in fade-in duration-300">
            <div className="flex items-start justify-between border-b border-slate-800 pb-4">
              <div className="space-y-1">
                <span className="inline-flex items-center space-x-1 text-[11px] font-bold text-emerald-400 bg-emerald-500/15 px-2.5 py-0.5 rounded border border-emerald-500/30">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>वैध एवं सत्यापित अभिलेख (AUTHENTIC & VERIFIED)</span>
                </span>
                <h3 className="text-lg font-bold text-slate-100 flex items-center space-x-2 pt-1">
                  <Building2 className="w-4 h-4 text-amber-400" />
                  <span>{result.school_name}</span>
                </h3>
              </div>
              <button
                onClick={() => window.print()}
                className="flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>प्रिंट करें</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
                <span className="text-slate-400 text-[11px]">छात्र का नाम</span>
                <p className="font-semibold text-slate-100 text-sm mt-0.5">
                  {result.first_name} {result.last_name || ''}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
                <span className="text-slate-400 text-[11px]">पिता का नाम</span>
                <p className="font-semibold text-slate-100 text-sm mt-0.5">{result.father_name}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
                <span className="text-slate-400 text-[11px]">पंजी क्रमांक (Scholar No)</span>
                <p className="font-mono font-bold text-amber-400 mt-0.5">{result.scholar_number}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
                <span className="text-slate-400 text-[11px]">TC क्रमांक / निर्गत तिथि</span>
                <p className="font-mono text-slate-200 mt-0.5">
                  {result.tc_number} · {result.issue_date?.slice(0, 10)}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
                <span className="text-slate-400 text-[11px]">जन्म तिथि (DOB)</span>
                <p className="font-mono text-slate-200 mt-0.5">{result.date_of_birth?.slice(0, 10)}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
                <span className="text-slate-400 text-[11px]">अंतिम कक्षा / विद्यालय छोड़ने का दिन</span>
                <p className="font-medium text-slate-200 mt-0.5">
                  {result.last_class_studied} {result.date_of_leaving ? `· ${result.date_of_leaving.slice(0, 10)}` : ''}
                </p>
              </div>
            </div>

            {/* Cryptographic Proof Hash */}
            <div className="p-3 rounded-xl bg-slate-950 border border-emerald-500/30 text-[11px] font-mono flex flex-col space-y-1">
              <span className="text-slate-400 font-sans text-[10px] uppercase tracking-wider flex items-center space-x-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>डिजिटल हस्ताक्षर एवं सुरक्षा हैश (SHA-256)</span>
              </span>
              <span className="text-emerald-400 break-all select-all">{result.verification_hash}</span>
            </div>
          </div>
        )}

        {/* Error / Not Found */}
        {errorMsg && hasSearched && (
          <div className="p-5 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-start space-x-3 text-xs text-rose-300">
            <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-rose-200 text-sm">प्रमाण-पत्र सत्यापित नहीं हो सका</p>
              <p className="mt-1 leading-relaxed text-rose-300/90">{errorMsg}</p>
              <p className="mt-2 text-[11px] text-slate-400">
                कृपया जांचें कि क्रमांक सही रूप से दर्ज किया गया है अथवा संबंधित विद्यालय से संपर्क करें।
              </p>
            </div>
          </div>
        )}

        <div className="text-center text-[11px] text-slate-500 pt-6">
          NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED · Brand: NASVEN
        </div>
      </div>
    </div>
  );
}

export default function VerifyTcPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#060913] text-slate-100 flex items-center justify-center font-mono text-xs">
          सत्यापन पोर्टल लोड हो रहा है...
        </div>
      }
    >
      <VerifyTcContent />
    </Suspense>
  );
}
