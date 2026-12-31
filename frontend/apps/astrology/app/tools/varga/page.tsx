'use client';

import { useState } from 'react';
import ToolShell from '@/components/ToolShell';
import BirthDetailsForm from '@/components/BirthDetailsForm';
import dynamic from 'next/dynamic';
const KundliSvg = dynamic(() => import('@/components/KundliSvg'), { ssr: false, loading: () => <div className="h-64 animate-pulse rounded-xl bg-surface/40" /> });
import { calcVarga } from '@/lib/tools';
import type { BirthInput } from '@/lib/types';
import { createLatestCalculation, type CalculationState } from '@/lib/chart-request-state';

type VargaPlanet = {
  name: string;
  rashiNum: number | null;
  rashiName: string | null;
  rashiLord?: string | null;
  longitudeInVarga?: number | null;
};

type VargaChartMap = Record<string, { vargaName: string; vargaNum: number; planets: Record<string, VargaPlanet> }>;

export default function VargaToolPage() {
  const [calculation, setCalculation] = useState<CalculationState<BirthInput, VargaChartMap>>({ status: 'idle' });
  const [calculateLatest] = useState(() => createLatestCalculation<BirthInput, VargaChartMap>());
  const [preferredVarga, setPreferredVarga] = useState('D9');

  const run = (birth: BirthInput) => calculateLatest(
    birth,
    input => calcVarga({ ...input, method: 'parashari' }),
    setCalculation,
    {
      failed: 'षोडशवर्ग गणना विफल रही।',
      unavailable: 'सर्वर से संपर्क नहीं हो सका।',
    },
  );

  const loading = calculation.status === 'loading';
  const error = calculation.status === 'error' ? calculation.message : '';
  const data = calculation.status === 'success' ? calculation.data : null;
  const input = calculation.status === 'success' ? calculation.input : null;
  const keys = data ? Object.keys(data) : [];
  const selectedVarga = data?.[preferredVarga] ? preferredVarga : (keys[0] || preferredVarga);
  const active = data?.[selectedVarga] || null;

  return (
    <ToolShell
      title="षोडशवर्ग एवं विभागीय कुंडली (D1–D60)"
      subtitle="लग्न, होरा (D2), द्रेष्काण (D3), सप्तांश (D7), नवमांश (D9), दशमांश (D10) एवं षष्ट्यांश (D60)।"
    >
      <div className="mb-6 rounded-xl border border-line bg-surface/40 p-5">
        <BirthDetailsForm onSubmit={run} loading={loading} />
        {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
      </div>

      {data && (
        <div className="space-y-6">
          <div className="flex flex-wrap gap-2">
            {keys.map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setPreferredVarga(k)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  selectedVarga === k ? 'bg-accent text-accent-contrast' : 'bg-surface text-text-soft hover:bg-line'
                }`}
              >
                {k} • {data[k].vargaName}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <KundliSvg input={input} varga={selectedVarga} />

            {active && (
              <div className="overflow-x-auto rounded-xl border border-line bg-surface/40 p-4">
                <h2 className="mb-3 text-base font-semibold text-amber-300">
                  {selectedVarga} — {active.vargaName}
                </h2>
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-line text-muted">
                      <th className="py-2 pr-3">ग्रह / लग्न</th>
                      <th className="py-2 pr-3">राशि</th>
                      <th className="py-2 pr-3">राशि स्वामी</th>
                      <th className="py-2">अंश</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line/60">
                    {Object.entries(active.planets).map(([key, p]) => (
                      <tr key={key}>
                        <td className="py-2 pr-3 font-medium text-foreground">{p.name}</td>
                        <td className="py-2 pr-3 text-amber-300">{p.rashiName || '-'}</td>
                        <td className="py-2 pr-3 text-text-soft">{p.rashiLord || '-'}</td>
                        <td className="py-2 font-mono text-muted">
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
