'use client';

import { useState, useEffect, useRef } from 'react';
import ToolShell from '@/components/ToolShell';
import BirthDetailsForm from '@/components/BirthDetailsForm';
import { calcPanchang } from '@/lib/tools';
import { DEFAULT_DELHI_COORDS } from '@/lib/seo';
import type { PanchangResult, BirthInput } from '@/lib/types';

function fmtTime(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function PanchangToolClient({
  initialResult,
  istDateLabel,
  istYear,
  istMonth,
  istDay,
}: {
  initialResult: PanchangResult | null;
  istDateLabel: string;
  istYear: number;
  istMonth: number;
  istDay: number;
}) {
  const [result, setResult] = useState<PanchangResult | null>(initialResult);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const reqIdRef = useRef(0);

  useEffect(() => {
    if (initialResult) return;
    let cancelled = false;
    calcPanchang({
      year: istYear,
      month: istMonth,
      day: istDay,
      hour: 6,
      minute: 0,
      ...DEFAULT_DELHI_COORDS,
    })
      .then((res) => {
        if (!cancelled && res.success && res.data) setResult(res.data);
        else if (!cancelled) setError(res.error?.message || 'दैनिक पंचांग लोड नहीं हो सका।');
      })
      .catch(() => {
        if (!cancelled) setError('दैनिक पंचांग लोड नहीं हो सका।');
      });
    return () => {
      cancelled = true;
    };
  }, [initialResult, istYear, istMonth, istDay]);

  const run = async (birth: BirthInput) => {
    const reqId = ++reqIdRef.current;
    setLoading(true);
    setError('');
    try {
      const res = await calcPanchang(birth);
      if (reqId !== reqIdRef.current) return;
      if (res.success && res.data) setResult(res.data);
      else {
        setResult(null);
        setError(res.error?.message || 'गणना विफल रही।');
      }
    } catch {
      if (reqId === reqIdRef.current) {
        setResult(null);
        setError('सर्वर से संपर्क नहीं हो सका।');
      }
    } finally {
      if (reqId === reqIdRef.current) setLoading(false);
    }
  };

  return (
    <ToolShell
      title={`आज का वैदिक पंचांग — ${istDateLabel}`}
      subtitle="तिथि, नक्षत्र, योग, करण, वार, सूर्योदय एवं सूर्यास्त (नई दिल्ली IST स्वचालित दैनिक अद्यतन)।"
    >
      <div className="mb-6 rounded-xl border border-slate-800 bg-slate-900/40 p-5">
        <BirthDetailsForm onSubmit={run} loading={loading} buttonLabel="पंचांग देखें" />
        {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
      </div>

      {result && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-amber-500/25 bg-slate-900/40 p-5">
            <h2 className="mb-2 text-sm font-semibold text-amber-300">तिथि</h2>
            <p className="text-xl font-bold text-white">{result.tithi.name}</p>
            <p className="text-sm text-slate-400">{result.tithi.paksha} पक्ष</p>
            <p className="mt-2 text-xs text-slate-500">समाप्ति: {fmtTime(result.tithi.endTime)}</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-5">
            <h2 className="mb-2 text-sm font-semibold text-amber-300">नक्षत्र</h2>
            <p className="text-xl font-bold text-white">{result.nakshatra.name}</p>
            <p className="text-sm text-slate-400">पूर्ण हुआ: {result.nakshatra.percentage}%</p>
            <p className="mt-2 text-xs text-slate-500">समाप्ति: {fmtTime(result.nakshatra.endTime)}</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-5">
            <h2 className="mb-2 text-sm font-semibold text-amber-300">योग</h2>
            <p className="text-xl font-bold text-white">{result.yoga.name}</p>
            <p className="mt-2 text-xs text-slate-500">समाप्ति: {fmtTime(result.yoga.endTime)}</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-5">
            <h2 className="mb-2 text-sm font-semibold text-amber-300">करण</h2>
            <p className="text-xl font-bold text-white">{result.karana.name}</p>
            <p className="mt-2 text-xs text-slate-500">समाप्ति: {fmtTime(result.karana.endTime)}</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-5">
            <h2 className="mb-2 text-sm font-semibold text-amber-300">वार</h2>
            <p className="text-xl font-bold text-white">{result.vaar.name}</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-5">
            <h2 className="mb-2 text-sm font-semibold text-amber-300">दैनिक समय</h2>
            <div className="grid grid-cols-2 gap-1 text-sm text-slate-300">
              <span className="text-slate-500">सूर्योदय</span><span>{fmtTime(result.dailyTiming.sunrise)}</span>
              <span className="text-slate-500">सूर्यास्त</span><span>{fmtTime(result.dailyTiming.sunset)}</span>
              <span className="text-slate-500">चंद्रोदय</span><span>{fmtTime(result.dailyTiming.moonrise)}</span>
              <span className="text-slate-500">चंद्रास्त</span><span>{fmtTime(result.dailyTiming.moonset)}</span>
            </div>
          </div>
        </div>
      )}
    </ToolShell>
  );
}
