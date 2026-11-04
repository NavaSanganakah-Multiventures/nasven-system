'use client';

import { useState } from 'react';
import ToolShell from '@/components/ToolShell';
import BirthDetailsForm from '@/components/BirthDetailsForm';
import { calcYogas, calcDoshas } from '@/lib/tools';
import type { BirthInput } from '@/lib/types';
import { Sparkles, ShieldAlert, CheckCircle2, AlertTriangle } from 'lucide-react';

export default function YogasDoshasToolPage() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [yogasData, setYogasData] = useState<any>(null);
  const [doshasData, setDoshasData] = useState<any>(null);

  const run = async (birth: BirthInput) => {
    setLoading(true);
    setError('');
    try {
      const [yRes, dRes] = await Promise.all([calcYogas(birth), calcDoshas(birth)]);
      if (yRes.success && yRes.data) setYogasData(yRes.data);
      if (dRes.success && dRes.data) setDoshasData(dRes.data);
      if (!yRes.success && !dRes.success) {
        setError(yRes.error?.message || dRes.error?.message || 'गणना विफल रही।');
      }
    } catch {
      setError('सर्वर से संपर्क नहीं हो सका।');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ToolShell
      title="वैदिक योग एवं दोष विश्लेषण"
      subtitle="बृहत्पाराशर होरा शास्त्र के अनुसार पंचमहापुरुष, राजयोग, धनयोग, मांगलिक व कालसर्प दोष की सूक्ष्म जांच।"
    >
      <div className="mb-6 rounded-xl border border-slate-800 bg-slate-900/40 p-5">
        <BirthDetailsForm onSubmit={run} loading={loading} />
        {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
      </div>

      {doshasData && (
        <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Manglik Analysis */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-semibold text-white">
                <ShieldAlert className="h-5 w-5 text-amber-400" /> मांगलिक (कुज) दोष
              </h3>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                  doshasData.manglik.hasManglik ? 'bg-red-500/20 text-red-300' : 'bg-emerald-500/20 text-emerald-300'
                }`}
              >
                {doshasData.manglik.hasManglik ? `सक्रिय (${doshasData.manglik.severity})` : 'दोषमुक्त'}
              </span>
            </div>
            <p className="text-sm text-slate-300">{doshasData.manglik.effectiveConclusion}</p>
            {doshasData.manglik.pariharas?.length > 0 && (
              <div className="mt-3 rounded-lg border border-emerald-500/30 bg-emerald-950/20 p-3 text-xs text-emerald-300">
                <strong className="block font-semibold">शास्त्रीय परिहार:</strong>
                <ul className="mt-1 list-disc pl-4 space-y-1">
                  {doshasData.manglik.pariharas.map((p: string, i: number) => (
                    <li key={i}>{p}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Kaal Sarp Analysis */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-semibold text-white">
                <AlertTriangle className="h-5 w-5 text-purple-400" /> कालसर्प योग
              </h3>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                  doshasData.kaalSarp.hasKaalSarp ? 'bg-purple-500/20 text-purple-300' : 'bg-emerald-500/20 text-emerald-300'
                }`}
              >
                {doshasData.kaalSarp.hasKaalSarp ? doshasData.kaalSarp.category : 'दोषमुक्त'}
              </span>
            </div>
            <p className="text-sm text-slate-300">{doshasData.kaalSarp.description}</p>
            {doshasData.kaalSarp.hasKaalSarp && (
              <div className="mt-3 rounded-lg border border-purple-500/30 bg-purple-950/20 p-3 text-xs text-purple-300">
                <strong className="block font-semibold">शास्त्रीय उपाय:</strong>
                <p className="mt-1">{doshasData.kaalSarp.remedy}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {yogasData && (
        <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-5">
          <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
            <h3 className="flex items-center gap-2 text-lg font-semibold text-white">
              <Sparkles className="h-5 w-5 text-amber-400" /> पत्रिका में उपस्थित शुभ योग
            </h3>
            <span className="rounded-full bg-amber-500/20 px-3 py-1 text-xs font-medium text-amber-300">
              कुल योग: {yogasData.totalYogasFound}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {yogasData.yogas?.map((y: any, idx: number) => (
              <div key={idx} className="rounded-lg border border-slate-800/80 bg-slate-950/40 p-4">
                <div className="mb-2 flex items-center justify-between">
                  <h4 className="font-semibold text-amber-300">{y.name}</h4>
                  <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] uppercase tracking-wider text-slate-300">
                    {y.category}
                  </span>
                </div>
                <p className="mb-2 text-xs text-slate-400">{y.description}</p>
                <div className="rounded bg-white/[0.02] p-2 text-xs text-slate-200">
                  <strong className="text-emerald-400">फल: </strong>
                  {y.fruits}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </ToolShell>
  );
}
