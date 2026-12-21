'use client';

// Astrology NASA — dedicated Gochar tool (the /tools/gochar route used to 404;
// the calculation already lives in /tools/transit, this is the focused page).

import { useState } from 'react';
import ToolShell from '@/components/ToolShell';
import ResearchOutputNotice from '@/components/ResearchOutputNotice';
import BirthDetailsForm from '@/components/BirthDetailsForm';
import { calcGochar } from '@/lib/tools';
import type { GocharResult, BirthInput } from '@/lib/types';

export default function GocharToolPage() {
  const [gochar, setGochar] = useState<GocharResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const runGochar = async (birth: BirthInput) => {
    setLoading(true);
    setError('');
    const res = await calcGochar(birth);
    setLoading(false);
    if (res.success && res.data) setGochar(res.data);
    else setError(res.error?.message || 'गोचर गणना विफल रही।');
  };

  return (
    <ToolShell
      title="गोचर फल"
      subtitle="जन्म कुंडली से वर्तमान ग्रह-गोचर, नक्षत्र और लग्न/चंद्र से भाव फल।"
      showResearchNotice={false}
    >
      <div className="mb-6 rounded-xl border border-line bg-surface/40 p-5">
        <h2 className="mb-3 text-sm font-semibold text-amber-300">जन्म विवरण भरिए</h2>
        <BirthDetailsForm onSubmit={runGochar} loading={loading} />
      </div>
      {error && <p className="mb-4 text-sm text-red-400">{error}</p>}

      {gochar && (
        <div className="mb-8 space-y-3">
          <div className="overflow-x-auto rounded-xl border border-line bg-surface/40">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs uppercase text-muted">
                  <th className="px-4 py-3">ग्रह</th>
                  <th className="px-4 py-3">गोचर राशि</th>
                  <th className="px-4 py-3">नक्षत्र</th>
                  <th className="px-4 py-3">लग्न से भाव</th>
                  <th className="px-4 py-3">चंद्र से भाव</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(gochar.gochar).map(([key, g]) => (
                  <tr key={key} className="border-b border-line/60">
                    <td className="px-4 py-2.5 font-medium text-foreground">{g.name}</td>
                    <td className="px-4 py-2.5 text-amber-300">{g.transitRashiName}</td>
                    <td className="px-4 py-2.5 text-text-soft">{g.transitNakshatraName}</td>
                    <td className="px-4 py-2.5 text-text-soft">{g.bhavFromLagna}</td>
                    <td className="px-4 py-2.5 text-text-soft">{g.bhavFromMoon}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ResearchOutputNotice className="mt-0" />
        </div>
      )}

      <p className="text-sm text-muted">
        ग्रह राशि-प्रवेश का सटीक समय और सौर संक्रांति{' '}
        <a href="/tools/transit" className="text-amber-300 underline">
          गोचर व संक्रांति
        </a>{' '}
        पृष्ठ पर देखिए।
      </p>
    </ToolShell>
  );
}
