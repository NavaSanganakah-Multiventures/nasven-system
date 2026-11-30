'use client';

import { useState } from 'react';
import ToolShell from '@/components/ToolShell';
import BirthDetailsForm from '@/components/BirthDetailsForm';
import { calcAshtakvarga } from '@/lib/tools';
import type { BirthInput } from '@/lib/types';

type SavEntry = { points: number; interpretation: string };
type AshtakvargaRes = {
  lagna: string;
  sarvashtakvarga: Record<string, SavEntry>;
  bhinnaAshtakvarga: Record<string, Record<string, number>>;
};

export default function AshtakavargaToolPage() {
  const [data, setData] = useState<AshtakvargaRes | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const run = async (birth: BirthInput) => {
    setLoading(true);
    setError('');
    try {
      const res = await calcAshtakvarga(birth);
      if (res.success && res.data) {
        setData(res.data);
      } else {
        setError(res.error?.message || 'अष्टकवर्ग गणना विफल रही।');
      }
    } catch {
      setError('सर्वर से संपर्क नहीं हो सका।');
    } finally {
      setLoading(false);
    }
  };

  const rashiEntries = data ? Object.entries(data.sarvashtakvarga) : [];
  const planetRows = data ? Object.entries(data.bhinnaAshtakvarga) : [];
  const totalBindu = rashiEntries.reduce((acc, [, v]) => acc + Number(v.points || 0), 0);

  return (
    <ToolShell
      title="अष्टकवर्ग एवं सर्वाष्टकवर्ग"
      subtitle="12 राशियों के लिए सर्वाष्टकवर्ग बिंदु (SAV) एवं सूर्य से शनि तक भिन्नाष्टकवर्ग (BAV) तालिका।"
    >
      <div className="mb-6 rounded-xl border border-slate-800 bg-slate-900/40 p-5">
        <BirthDetailsForm onSubmit={run} loading={loading} />
        {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
      </div>

      {data && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/20 bg-amber-500/5 px-4 py-3 text-sm">
            <span className="text-slate-200">
              <strong className="text-amber-300">लग्न:</strong> {data.lagna}
            </span>
            <span className="text-xs text-slate-300">
              कुल सर्वाष्टकवर्ग बिंदु: <strong className="text-amber-300">{totalBindu}</strong>
            </span>
          </div>

          <section>
            <h2 className="mb-3 text-base font-semibold text-white">सर्वाष्टकवर्ग (Sarvashtakavarga — राशि अनुसार)</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {rashiEntries.map(([rashi, info]) => {
                const badgeCls =
                  info.points > 28
                    ? 'border-emerald-500/30 bg-emerald-950/20 text-emerald-300'
                    : info.points < 28
                      ? 'border-rose-500/30 bg-rose-950/20 text-rose-300'
                      : 'border-amber-500/30 bg-amber-950/20 text-amber-300';
                return (
                  <div key={rashi} className={`rounded-xl border p-4 ${badgeCls}`}>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-200">{rashi}</span>
                      <span className="text-xl font-bold">{info.points}</span>
                    </div>
                    <p className="mt-1.5 text-[11px] text-slate-300">{info.interpretation}</p>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/40 p-4">
            <h2 className="mb-3 text-base font-semibold text-white">भिन्नाष्टकवर्ग सारणी (Bhinnashtakavarga)</h2>
            <table className="w-full min-w-[700px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 pr-3">ग्रह</th>
                  {rashiEntries.map(([r]) => (
                    <th key={r} className="px-2 py-2 text-center">{r.split(' ')[0]}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {planetRows.map(([planet, scores]) => (
                  <tr key={planet}>
                    <td className="py-2 pr-3 font-semibold text-amber-300">{planet}</td>
                    {rashiEntries.map(([r]) => (
                      <td key={r} className="px-2 py-2 text-center text-slate-200">{scores[r] ?? 0}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      )}
    </ToolShell>
  );
}
