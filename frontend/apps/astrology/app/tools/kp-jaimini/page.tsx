'use client';

import { useState } from 'react';
import ToolShell from '@/components/ToolShell';
import BirthDetailsForm from '@/components/BirthDetailsForm';
import { calcKp, calcJaimini } from '@/lib/tools';
import type { BirthInput } from '@/lib/types';
import { Compass, Star, Award, Layers } from 'lucide-react';

export default function KpJaiminiToolPage() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [kpData, setKpData] = useState<any>(null);
  const [jaiminiData, setJaiminiData] = useState<any>(null);

  const run = async (birth: BirthInput) => {
    setLoading(true);
    setError('');
    try {
      const [kpRes, jRes] = await Promise.all([calcKp(birth), calcJaimini(birth)]);
      if (kpRes.success && kpRes.data) setKpData(kpRes.data);
      if (jRes.success && jRes.data) setJaiminiData(jRes.data);
      if (!kpRes.success && !jRes.success) {
        setError(kpRes.error?.message || jRes.error?.message || 'गणना विफल रही।');
      }
    } catch {
      setError('सर्वर से संपर्क नहीं हो सका।');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ToolShell
      title="के.पी. (KP) एवं जैमिनी ज्योतिष प्रणाली"
      subtitle="कृष्णमूर्ति पद्धति प्लेसिडस उप-स्वामी (Sub-Lord), 4-स्तरीय कारक, तथा जैमिनी चर कारक (AK-DK) व आरूढ़ पद।"
    >
      <div className="mb-6 rounded-xl border border-slate-800 bg-slate-900/40 p-5">
        <BirthDetailsForm onSubmit={run} loading={loading} />
        {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
      </div>

      {jaiminiData && (
        <div className="mb-6 rounded-xl border border-slate-800 bg-slate-900/40 p-5">
          <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
            <h3 className="flex items-center gap-2 text-lg font-semibold text-white">
              <Award className="h-5 w-5 text-amber-400" /> जैमिनी चर कारक (Chara Karakas)
            </h3>
            <span className="text-xs text-amber-300">
              कारकांश लग्न: {jaiminiData.karakamsha.signName} (राशि {jaiminiData.karakamsha.signIndex})
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {jaiminiData.karakas?.map((k: any) => (
              <div key={k.code} className="rounded-lg border border-slate-800 bg-slate-950/60 p-3.5 text-xs">
                <div className="flex items-center justify-between font-semibold text-white">
                  <span>{k.nameHindi} ({k.code})</span>
                  <span className="text-amber-400">{k.planet}</span>
                </div>
                <p className="mt-1 text-slate-400">{k.signName} ({k.degreeInSign.toFixed(2)}°)</p>
                <p className="mt-2 text-[11px] text-slate-500 leading-tight">{k.significance}</p>
              </div>
            ))}
          </div>

          {/* Arudha Padas */}
          <div className="mt-5 border-t border-slate-800/80 pt-4">
            <h4 className="mb-2 text-xs font-semibold uppercase text-slate-400">आरूढ़ पद (Arudha Padas)</h4>
            <div className="flex flex-wrap gap-2">
              {jaiminiData.arudhaPadas?.map((a: any) => (
                <div key={a.code} className="rounded-md border border-slate-800 bg-white/[0.02] px-2.5 py-1 text-xs">
                  <span className="font-semibold text-amber-300">{a.code}:</span>{' '}
                  <span className="text-slate-300">{a.signName}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {kpData && (
        <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-5">
          <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
            <h3 className="flex items-center gap-2 text-lg font-semibold text-white">
              <Compass className="h-5 w-5 text-indigo-400" /> के.पी. भाव सन्धियां एवं उप-स्वामी (Sub-Lords)
            </h3>
            <div className="text-xs text-slate-400">
              रूलिंग प्लैनेट्स:{' '}
              <span className="font-semibold text-amber-300">
                {kpData.rulingPlanets?.primaryRulingPlanets?.join(', ')}
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="px-3 py-2">भाव</th>
                  <th className="px-3 py-2">भाव मध्य (Cusp)</th>
                  <th className="px-3 py-2">राशि स्वामी</th>
                  <th className="px-3 py-2">नक्षत्र स्वामी</th>
                  <th className="px-3 py-2 text-amber-400 font-semibold">उप-स्वामी (Sub-Lord)</th>
                  <th className="px-3 py-2">उप-उप स्वामी</th>
                </tr>
              </thead>
              <tbody>
                {kpData.cusps?.map((c: any) => (
                  <tr key={c.house} className="border-b border-slate-800/40 hover:bg-white/[0.02]">
                    <td className="px-3 py-2 font-medium text-white">भाव {c.house}</td>
                    <td className="px-3 py-2 font-mono text-slate-300">{c.cusp.toFixed(2)}°</td>
                    <td className="px-3 py-2 text-slate-300">{c.kp.signLord}</td>
                    <td className="px-3 py-2 text-slate-300">{c.kp.starLord}</td>
                    <td className="px-3 py-2 font-semibold text-amber-300">{c.kp.subLord}</td>
                    <td className="px-3 py-2 text-slate-400">{c.kp.subSubLord}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </ToolShell>
  );
}
