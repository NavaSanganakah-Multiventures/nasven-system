'use client';

import { useState } from 'react';
import ToolShell from '@/components/ToolShell';
import BirthDetailsForm from '@/components/BirthDetailsForm';
import dynamic from 'next/dynamic';
const KundliSvg = dynamic(() => import('@/components/KundliSvg'), { ssr: false, loading: () => <div className="h-64 animate-pulse rounded-xl bg-slate-900/40" /> });
import { calcVarga } from '@/lib/tools';
import type { BirthInput } from '@/lib/types';

type VargaPlanet = {
  name: string;
  rashiNum: number | null;
  rashiName: string | null;
  rashiLord?: string | null;
  longitudeInVarga?: number | null;
};

type VargaChartMap = Record<string, { vargaName: string; vargaNum: number; planets: Record<string, VargaPlanet> }>;

export default function VargaToolPage() {
  const [data, setData] = useState<VargaChartMap | null>(null);
  const [input, setInput] = useState<BirthInput | null>(null);
  const [selectedVarga, setSelectedVarga] = useState('D9');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const run = async (birth: BirthInput) => {
    setLoading(true);
    setError('');
    setInput(birth);
    try {
      const res = await calcVarga({ ...birth, method: 'parashari' });
      if (res.success && res.data) {
        setData(res.data);
        if (!res.data[selectedVarga]) {
          const first = Object.keys(res.data)[0];
          if (first) setSelectedVarga(first);
        }
      } else {
        setError(res.error?.message || 'षोडशवर्ग गणना विफल रही।');
      }
    } catch {
      setError('सर्वर से संपर्क नहीं हो सका।');
    } finally {
      setLoading(false);
    }
  };

  const keys = data ? Object.keys(data) : [];
  const active = data?.[selectedVarga] || null;

  return (
    <ToolShell
      title="षोडशवर्ग एवं विभागीय कुंडली (D1–D60)"
      subtitle="लग्न, होरा (D2), द्रेष्काण (D3), सप्तांश (D7), नवमांश (D9), दशमांश (D10) एवं षष्ट्यांश (D60)।"
    >
      <div className="mb-6 rounded-xl border border-slate-800 bg-slate-900/40 p-5">
        <BirthDetailsForm onSubmit={run} loading={loading} />
        {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
      </div>

      {data && (
        <div className="space-y-6">
          <div className="flex flex-wrap gap-2">
            {keys.map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setSelectedVarga(k)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  selectedVarga === k ? 'bg-amber-500 text-accent-contrast' : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                }`}
              >
                {k} • {data[k].vargaName}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <KundliSvg input={input} varga={selectedVarga} />

            {active && (
              <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/40 p-4">
                <h2 className="mb-3 text-base font-semibold text-amber-300">
                  {selectedVarga} — {active.vargaName}
                </h2>
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="py-2 pr-3">ग्रह / लग्न</th>
                      <th className="py-2 pr-3">राशि</th>
                      <th className="py-2 pr-3">राशि स्वामी</th>
                      <th className="py-2">अंश</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {Object.entries(active.planets).map(([key, p]) => (
                      <tr key={key}>
                        <td className="py-2 pr-3 font-medium text-white">{p.name}</td>
                        <td className="py-2 pr-3 text-amber-300">{p.rashiName || '-'}</td>
                        <td className="py-2 pr-3 text-slate-300">{p.rashiLord || '-'}</td>
                        <td className="py-2 font-mono text-slate-400">
                          {p.longitudeInVarga != null ? `${p.longitudeInVarga.toFixed(2)}°` : '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </ToolShell>
  );
}
