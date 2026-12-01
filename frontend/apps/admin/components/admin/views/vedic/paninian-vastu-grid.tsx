'use client';

import React, { useState } from 'react';
import { Cpu, Compass, CheckCircle2, XCircle, Sparkles } from 'lucide-react';
import { vedicApi, PaninianValidationResult, VastuCrossAnalytics } from '@/lib/vedic-api';

interface PaninianVastuGridProps {
  token: string | null;
  vastuAnalytics: VastuCrossAnalytics | null;
}

export function PaninianVastuGrid({ token, vastuAnalytics }: PaninianVastuGridProps) {
  const [parseType, setParseType] = useState<'PAN' | 'GSTIN' | 'CIN'>('PAN');
  const [parseInput, setParseInput] = useState('AAMCN2157L');
  const [parseResult, setParseResult] = useState<PaninianValidationResult | null>(null);
  const [isParsing, setIsParsing] = useState(false);

  const handleValidatePaninian = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !parseInput.trim()) return;
    setIsParsing(true);
    const res = await vedicApi.validatePaninian(token, parseType, parseInput.trim());
    if (res.success && res.data) setParseResult(res.data);
    setIsParsing(false);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Paninian CFG Parser Playground */}
      <div className="p-5 rounded-2xl bg-[#0a0f1d] border border-slate-800 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-cyan-400" />
            <h3 className="text-sm font-semibold text-slate-200">पाणिनीय व्याकरण पार्सर (Paninian CFG Engine)</h3>
          </div>
          <span className="text-[10px] font-mono text-cyan-400">&lt; 100μs Latency</span>
        </div>

        <form onSubmit={handleValidatePaninian} className="space-y-3">
          <div className="flex gap-2">
            <select
              value={parseType}
              onChange={(e) => setParseType(e.target.value as any)}
              className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
            >
              <option value="PAN">PAN कार्ड</option>
              <option value="GSTIN">GSTIN नंबर</option>
              <option value="CIN">CIN कॉर्पोरेट</option>
            </select>
            <input
              type="text"
              value={parseInput}
              onChange={(e) => setParseInput(e.target.value.toUpperCase())}
              placeholder="उदा. AAMCN2157L"
              className="flex-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-200 font-mono focus:outline-none focus:border-cyan-500"
            />
            <button
              type="submit"
              disabled={isParsing}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-cyan-600 hover:bg-cyan-500 text-slate-950 font-bold transition cursor-pointer"
            >
              {isParsing ? '...' : 'जाँचें (Parse)'}
            </button>
          </div>

          {parseResult && (
            <div className={`p-3.5 rounded-xl border text-xs space-y-2 ${
              parseResult.isValid ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300' : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
            }`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 font-bold">
                  {parseResult.isValid ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                  <span>{parseResult.isValid ? 'वैध (Valid Format)' : 'अवैध (Invalid Structure)'}</span>
                </div>
                <span className="text-[10px] font-mono text-slate-400">
                  पार्सिंग समय: {parseResult.parsedInMicroseconds}μs
                </span>
              </div>
              {parseResult.components && (
                <pre className="p-2 rounded bg-slate-950/80 text-[10px] font-mono text-slate-300 overflow-x-auto">
                  {JSON.stringify(parseResult.components, null, 2)}
                </pre>
              )}
            </div>
          )}
        </form>
      </div>

      {/* Vastu Shastra Spatial Map & Insights */}
      <div className="p-5 rounded-2xl bg-[#0a0f1d] border border-slate-800 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-amber-400" />
            <h3 className="text-sm font-semibold text-slate-200">वास्तु शास्त्र स्पेस इंटेलिजेंस (Spatial Mesh)</h3>
          </div>
          <span className="text-[10px] font-mono text-amber-400">8 दिशा अष्टकोण</span>
        </div>

        {vastuAnalytics ? (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800">
                <span className="text-[10px] text-slate-400 font-mono">परामर्श वित्तीय आभा (Consultation Aura)</span>
                <p className="text-xs font-bold text-emerald-400 mt-0.5">{vastuAnalytics.financialAura.financialHealth}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800">
                <span className="text-[10px] text-slate-400 font-mono">परामर्श तनाव स्तर (Consultation Stress)</span>
                <p className="text-xs font-bold text-amber-400 mt-0.5">{vastuAnalytics.stressIndex.stressLevel}</p>
              </div>
            </div>

            <div>
              <span className="text-[10px] font-mono text-amber-400 uppercase tracking-wider">वैदिक ऊर्जा समाधान (Remediation Insights):</span>
              <ul className="mt-1 space-y-1">
                {vastuAnalytics.remediationInsights.map((ins, i) => (
                  <li key={i} className="text-xs text-slate-300 flex items-start gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                    <span>{ins}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-500 py-4 text-center">वास्तु डेटा लोड हो रहा है...</p>
        )}
      </div>
    </div>
  );
}

