'use client';

import { useState } from 'react';
import ToolShell from '@/components/ToolShell';
import BirthDetailsForm from '@/components/BirthDetailsForm';
import { calcLalKitab } from '@/lib/tools';
import type { BirthInput } from '@/lib/types';

type LalKitabRes = {
  lagna?: { house: number; rashi: number; name: string };
  planets: Record<string, { name: string; house: number; rashi?: number }>;
};

export default function LalKitabToolPage() {
  const [data, setData] = useState<LalKitabRes | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const run = async (birth: BirthInput) => {
    setLoading(true);
    setError('');
    try {
      const res = await calcLalKitab(birth);
      if (res.success && res.data) {
        setData(res.data);
      } else {
        setError(res.error?.message || 'लाल किताब गणना विफल रही।');
      }
    } catch {
      setError('सर्वर से संपर्क नहीं हो सका।');
    } finally {
      setLoading(false);
    }
  };

  const houses = Array.from({ length: 12 }, (_, idx) => idx + 1);
  const planetEntries = data ? Object.entries(data.planets) : [];

  return (
    <ToolShell
      title="लाल किताब चक्र एवं भाव स्थिति"
      subtitle="कालपुरुष सिद्धांत (प्रथम भाव मेष राशि) के आधार पर लाल किताब कुंडली में नवग्रहों की भाव स्थिति।"
    >
      <div className="mb-6 rounded-xl border border-slate-800 bg-slate-900/40 p-5">
        <BirthDetailsForm onSubmit={run} loading={loading} />
        {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
      </div>

      {data && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {houses.map((h) => {
              const inHouse = planetEntries.filter(([, p]) => p.house === h);
              return (
                <div key={h} className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
                  <p className="text-xs font-semibold text-amber-300">भाव {h}</p>
                  {inHouse.length === 0 ? (
                    <p className="mt-2 text-xs text-slate-500">रिक्त भाव</p>
                  ) : (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {inHouse.map(([k, p]) => (
                        <span
                          key={k}
                          className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-xs text-amber-200"
                        >
                          {p.name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/40 p-4">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 pr-4">ग्रह</th>
                  <th className="py-2 pr-4">लाल किताब भाव</th>
                  <th className="py-2">कालपुरुष राशि अंक</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {planetEntries.map(([k, p]) => (
                  <tr key={k}>
                    <td className="py-2 pr-4 font-semibold text-white">{p.name}</td>
                    <td className="py-2 pr-4 text-amber-300">भाव {p.house}</td>
                    <td className="py-2 text-slate-300">राशि {p.rashi ?? p.house}</td>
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
