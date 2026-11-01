'use client';

// Astrology NASA — Kundli tool: planetary positions table + SVG chart

import { useState } from 'react';
import ToolShell from '@/components/ToolShell';
import BirthDetailsForm from '@/components/BirthDetailsForm';
import KundliSvg from '@/components/KundliSvg';
import { calcAstro } from '@/lib/tools';
import type { AstroResult, BirthInput } from '@/lib/types';

const ORDER = ['lagna', 'sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu', 'ketu', 'uranus', 'neptune', 'pluto'];

export default function AstroToolPage() {
  const [result, setResult] = useState<AstroResult | null>(null);
  const [input, setInput] = useState<BirthInput | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const run = async (birth: BirthInput) => {
    setLoading(true);
    setError('');
    setInput(birth);
    const res = await calcAstro(birth);
    setLoading(false);
    if (res.success && res.data) {
      setResult(res.data);
    } else {
      setResult(null);
      setError(res.error?.message || 'गणना विफल रही।');
    }
  };

  return (
    <ToolShell
      title="कुंडली व ग्रह स्थिति"
      subtitle="जन्म विवरण भरें — ग्रहों की सायन/निरयण स्थिति, राशि, नक्षत्र, भाव और SVG कुंडली चक्र।"
    >
      <div className="mb-6 rounded-xl border border-slate-800 bg-slate-900/40 p-5">
        <BirthDetailsForm onSubmit={run} loading={loading} />
        {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
      </div>

      {result && input && <KundliSvg input={input} />}

      {result && (
        <div className="mt-6 overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/40">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-xs uppercase text-slate-400">
                <th className="px-4 py-3">ग्रह</th>
                <th className="px-4 py-3">राशि</th>
                <th className="px-4 py-3">नक्षत्र</th>
                <th className="px-4 py-3">भाव</th>
                <th className="px-4 py-3">निरयण अंश</th>
              </tr>
            </thead>
            <tbody>
              {ORDER.map((key) => {
                const p = result.planets[key];
                if (!p) return null;
                return (
                  <tr key={key} className="border-b border-slate-800/60 hover:bg-white/[0.03]">
                    <td className="px-4 py-2.5 font-medium text-white">{p.name}</td>
                    <td className="px-4 py-2.5 text-amber-300">
                      {p.rashiName} <span className="text-slate-500">({p.rashi})</span>
                    </td>
                    <td className="px-4 py-2.5 text-slate-300">
                      {p.nakshatraName} <span className="text-slate-500">— {p.nakshatra_swami}</span>
                    </td>
                    <td className="px-4 py-2.5 text-slate-300">{p.bhav}</td>
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-300">{p.nirayana.toFixed(2)}°</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="px-4 py-2 text-xs text-slate-500">
            अयनांश: {result.ayanamsa.name} ({result.ayanamsa.value.toFixed(4)}°) • जूलियन दिवस: {result.julianDay.toFixed(2)}
          </p>
        </div>
      )}
    </ToolShell>
  );
}