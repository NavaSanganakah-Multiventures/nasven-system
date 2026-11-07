'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Sparkles,
  Sun,
  Shield,
  Activity,
  CheckCircle2,
  XCircle,
  Clock,
  Compass,
  Cpu,
  RefreshCw,
  Zap,
} from 'lucide-react';
import {
  vedicApi,
  VedicMuhurta,
  PaninianValidationResult,
  VastuCrossAnalytics,
  TrigunaProfile,
} from '@/lib/vedic-api';

interface VedicOsViewProps {
  token: string | null;
}

export function VedicOsView({ token }: VedicOsViewProps) {
  const [muhurta, setMuhurta] = useState<VedicMuhurta | null>(null);
  const [vastuAnalytics, setVastuAnalytics] = useState<VastuCrossAnalytics | null>(null);
  const [loading, setLoading] = useState(false);

  // Paninian Parser Playground State
  const [parseType, setParseType] = useState<'PAN' | 'GSTIN' | 'CIN'>('PAN');
  const [parseInput, setParseInput] = useState('AAMCN2157L');
  const [parseResult, setParseResult] = useState<PaninianValidationResult | null>(null);
  const [isParsing, setIsParsing] = useState(false);

  const loadVedicData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    const [muhurtaRes, vastuRes] = await Promise.all([
      vedicApi.getCurrentMuhurta(token),
      vedicApi.getVastuCrossAnalytics(token),
    ]);
    if (muhurtaRes.success && muhurtaRes.data?.muhurta) setMuhurta(muhurtaRes.data.muhurta);
    if (vastuRes.success && vastuRes.data?.analytics) setVastuAnalytics(vastuRes.data.analytics);
    setLoading(false);
  }, [token]);

  useEffect(() => {
    loadVedicData();
  }, [loadVedicData]);

  const handleValidatePaninian = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !parseInput.trim()) return;
    setIsParsing(true);
    const res = await vedicApi.validatePaninian(token, parseType, parseInput.trim());
    if (res.success && res.data) setParseResult(res.data);
    setIsParsing(false);
  };

  return (
    <div className="space-y-6">
      {/* View Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-2xl bg-[#090d1a] border border-amber-500/20 shadow-xl">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="px-2.5 py-0.5 rounded text-[11px] font-bold font-mono tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/30">
              V-OS ENGINE
            </span>
            <h2 className="text-xl font-bold text-slate-100 font-serif">नवसंगणकः वैदिक एंटरप्राइज ऑपरेटिंग सिस्टम</h2>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Vedanga Jyotish Kaal-Jnana, Paninian CFG Parser, Samkhya Tri-Guna & Vastu Spatial Mesh
          </p>
        </div>
        <button
          onClick={loadVedicData}
          disabled={loading}
          className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 transition cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>रिफ्रेश (Sync Telemetry)</span>
        </button>
      </div>

      {/* Grid: Kaal-Jnana Muhurta + Tri-Guna Engine */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Kaal-Jnana Muhurta Panel */}
        <div className="p-5 rounded-2xl bg-[#0a0f1d] border border-slate-800 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <Sun className="w-4 h-4 text-amber-400" />
              <h3 className="text-sm font-semibold text-slate-200">काल-ज्ञान एवं शुभ मुहूर्त (Vedanga Jyotish)</h3>
            </div>
            {muhurta && (
              <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                muhurta.isAuspicious ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
              }`}>
                स्कोर: {muhurta.suitabilityScore}%
              </span>
            )}
          </div>

          {muhurta ? (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800">
                  <span className="text-[10px] text-slate-400 font-mono">चौघड़िया (Choghadiya)</span>
                  <p className="text-sm font-bold text-amber-300 mt-0.5">{muhurta.choghadiya}</p>
                </div>
                <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800">
                  <span className="text-[10px] text-slate-400 font-mono">होरा अधिपति (Hora Lord)</span>
                  <p className="text-sm font-bold text-purple-300 mt-0.5">{muhurta.horaLord}</p>
                </div>
                <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 col-span-2">
                  <span className="text-[10px] text-slate-400 font-mono">तिथि व नक्षत्र (Ephemeris Resonance)</span>
                  <p className="text-xs font-semibold text-slate-200 mt-0.5">{muhurta.tithi} • {muhurta.nakshatra}</p>
                </div>
              </div>

              <div>
                <span className="text-[10px] font-mono text-emerald-400 uppercase tracking-wider">प्रशस्त कार्य (Recommended):</span>
                <ul className="mt-1 space-y-1">
                  {muhurta.recommendedActions.map((act, i) => (
                    <li key={i} className="text-xs text-slate-300 flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>{act}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-500 py-4 text-center">मुहूर्त डेटा लोड हो रहा है...</p>
          )}
        </div>

        {/* Samkhya Tri-Guna Psychometrics Overview */}
        <div className="p-5 rounded-2xl bg-[#0a0f1d] border border-slate-800 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-400" />
              <h3 className="text-sm font-semibold text-slate-200">सांख्य त्रिगुण प्रोफाइलर (Tri-Guna Psychometrics)</h3>
            </div>
            <span className="text-[10px] font-mono text-slate-400">Rule 12 Autonomous</span>
          </div>

          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-emerald-400 font-medium">सत्त्व (Sattva - विवेक / Clarity)</span>
                <span className="text-slate-300 font-mono">35%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                <div className="h-full bg-emerald-500 rounded-full" style={{ width: '35%' }} />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-amber-400 font-medium">रजस् (Rajas - पराक्रम / Execution)</span>
                <span className="text-slate-300 font-mono">45%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                <div className="h-full bg-amber-500 rounded-full" style={{ width: '45%' }} />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-purple-400 font-medium">तमस् (Tamas - स्थिरता / Endurance)</span>
                <span className="text-slate-300 font-mono">20%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                <div className="h-full bg-purple-500 rounded-full" style={{ width: '20%' }} />
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 text-[11px] text-slate-400 space-y-1">
              <p className="font-semibold text-slate-300">कार्य आबंटन वैदिक सूत्र (Task Allocation Formula):</p>
              <p>• Rajas उच्च: त्वरित सेल्स व डील क्लोजिंग (CRM Pipeline)</p>
              <p>• Sattva उच्च: वित्तीय ऑडिट, इनवॉइसिंग व नीति निर्माण (Books)</p>
              <p>• Tamas उच्च: सर्वर मॉनिटरिंग व रूटीन डेटा बैकअप</p>
            </div>
          </div>
        </div>
      </div>

      {/* Grid: Paninian Parser Playground + Vastu Spatial Map */}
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
                  <span className="text-[10px] text-slate-400 font-mono">वित्तीय स्वास्थ्य (Books Aura)</span>
                  <p className="text-xs font-bold text-emerald-400 mt-0.5">{vastuAnalytics.financialAura.financialHealth}</p>
                </div>
                <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800">
                  <span className="text-[10px] text-slate-400 font-mono">कार्यस्थल तनाव स्तर (Desk Stress)</span>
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
    </div>
  );
}
