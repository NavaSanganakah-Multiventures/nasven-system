'use client';

import React from 'react';
import { Sun, Activity, CheckCircle2 } from 'lucide-react';
import { VedicMuhurta } from '@/lib/vedic-api';

interface MuhurtaTrigunaGridProps {
  muhurta: VedicMuhurta | null;
}

export function MuhurtaTrigunaGrid({ muhurta }: MuhurtaTrigunaGridProps) {
  return (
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
  );
}

