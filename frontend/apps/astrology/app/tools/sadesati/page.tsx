'use client';

import { useState } from 'react';
import ToolShell from '@/components/ToolShell';
import BirthDetailsForm from '@/components/BirthDetailsForm';
import { calcSadeSati } from '@/lib/tools';
import type { BirthInput } from '@/lib/types';
import { Shield, Clock, Compass, AlertCircle } from 'lucide-react';

export default function SadeSatiToolPage() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [data, setData] = useState<any>(null);

  const run = async (birth: BirthInput) => {
    setLoading(true);
    setError('');
    try {
      const res = await calcSadeSati(birth);
      if (res.success && res.data) {
        setData(res.data);
      } else {
        setError(res.error?.message || 'गणना विफल रही।');
      }
    } catch {
      setError('सर्वर से संपर्क नहीं हो सका।');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ToolShell
      title="शनि साढ़े साती एवं ढैया चक्र"
      subtitle="जन्म चंद्र राशि के आधार पर साढ़े साती के तीनों चरण, कंटक/अष्टम ढैया एवं जीवन भर की सटीक समय-सारणी।"
    >
      <div className="mb-6 rounded-xl border border-slate-800 bg-slate-900/40 p-5">
        <BirthDetailsForm onSubmit={run} loading={loading} />
        {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
      </div>

      {data && (
        <div className="space-y-6">
          {/* Current Status Banner */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <span className="text-xs uppercase tracking-wider text-slate-400">जन्म चंद्र राशि</span>
                <h3 className="text-xl font-bold text-amber-300">
                  {data.natalMoonRashiName} (राशि {data.natalMoonRashi})
                </h3>
              </div>
              <div
                className={`rounded-lg px-4 py-2 text-sm font-medium ${
                  data.currentStatus.isUnderSadeSati || data.currentStatus.isUnderDhaiya
                    ? 'border border-amber-500/40 bg-amber-500/10 text-amber-300'
                    : 'border border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                }`}
              >
                {data.currentStatus.statusText}
              </div>
            </div>

            {data.currentStatus.recommendations?.length > 0 && (
              <div className="mt-4 rounded-lg border border-slate-800 bg-slate-950/40 p-3 text-xs text-slate-300">
                <strong className="block font-semibold text-amber-400">शास्त्रीय उपाय एवं सावधानियां:</strong>
                <ul className="mt-2 list-disc pl-4 space-y-1">
                  {data.currentStatus.recommendations.map((r: string, idx: number) => (
                    <li key={idx}>{r}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Lifecycle Cycles */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-5">
            <h3 className="mb-4 flex items-center gap-2 text-lg font-semibold text-white">
              <Clock className="h-5 w-5 text-amber-400" /> जीवन काल में साढ़े साती के चक्र
            </h3>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {data.lifecycleCycles?.map((cycle: any, cIdx: number) => (
                <div key={cIdx} className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                  <div className="mb-3 border-b border-slate-800 pb-2">
                    <h4 className="font-semibold text-white">{cycle.cycleName}</h4>
                    <span className="text-xs text-slate-400">अनुमानित आयु: {cycle.ageSpan}</span>
                  </div>

                  <div className="space-y-3">
                    {cycle.phases?.map((p: any, pIdx: number) => (
                      <div key={pIdx} className="rounded bg-white/[0.02] p-2.5 text-xs">
                        <div className="flex items-center justify-between font-medium text-amber-300">
                          <span>{p.phaseName}</span>
                          <span className="text-slate-400 font-mono">
                            {p.approxStartYear} - {p.approxEndYear}
                          </span>
                        </div>
                        <p className="mt-1 text-slate-400 leading-relaxed">{p.description}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </ToolShell>
  );
}
