'use client';

// Astrology NASA — Dasha tool (Vimshottari / Ashtottari / Yogini)

import { useState } from 'react';
import ToolShell from '@/components/ToolShell';
import BirthDetailsForm from '@/components/BirthDetailsForm';
import { calcDasha } from '@/lib/tools';
import type { DashaNode, DashaResult, BirthInput } from '@/lib/types';

type SystemKey = 'vimshottari' | 'ashtottari' | 'yogini';

const SYSTEMS: Array<{ key: SystemKey; label: string }> = [
  { key: 'vimshottari', label: 'विम्शोत्तरी (120 वर्ष)' },
  { key: 'ashtottari', label: 'अष्टोत्तरी (108 वर्ष)' },
  { key: 'yogini', label: 'योगिनी (36 वर्ष)' },
];

function DashaRow({ node, depth }: { node: DashaNode; depth: number }) {
  const label = node.yogini ? `${node.yogini} (${node.lord})` : node.lord;
  return (
    <div>
      <div
        className={`flex flex-wrap items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm ${
          node.isActive ? 'bg-amber-500/15 text-amber-200' : 'bg-slate-900/40 text-slate-300'
        }`}
        style={{ marginLeft: depth * 16 }}
      >
        <span className="font-medium">{label}</span>
        <span className="text-xs text-slate-400">
          {new Date(node.start).toLocaleDateString('en-IN')} → {new Date(node.end).toLocaleDateString('en-IN')}
          {node.isActive && <span className="ml-2 rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-accent-contrast">सक्रिय</span>}
        </span>
      </div>
      {node.sub?.map((child, i) => (
        <DashaRow key={i} node={child} depth={depth + 1} />
      ))}
    </div>
  );
}

export default function DashaToolPage() {
  const [system, setSystem] = useState<SystemKey>('vimshottari');
  const [result, setResult] = useState<DashaResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const run = async (birth: BirthInput) => {
    setLoading(true);
    setError('');
    const res = await calcDasha(birth, system);
    setLoading(false);
    if (res.success && res.data) setResult(res.data);
    else {
      setResult(null);
      setError(res.error?.message || 'गणना विफल रही।');
    }
  };

  return (
    <ToolShell title="दशा गणना" subtitle="जन्म विवरण से 5-स्तरीय दशा वृक्ष — सक्रिय महादशा पूरी तरह विस्तृत।">
      <div className="mb-6 rounded-xl border border-slate-800 bg-slate-900/40 p-5">
        <div className="mb-4 flex flex-wrap gap-2">
          {SYSTEMS.map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => setSystem(s.key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                system === s.key ? 'bg-amber-500 text-accent-contrast' : 'border border-slate-700 text-slate-300 hover:border-amber-500'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
        <BirthDetailsForm onSubmit={run} loading={loading} />
        {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
      </div>

      {result && (
        <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-5">
          <div className="mb-4 flex flex-wrap gap-4 text-sm text-slate-400">
            <span>पद्धति: <span className="text-white">{result.dashaSystem}</span></span>
            <span>जन्म नक्षत्र: <span className="text-amber-300">{result.startingNakshatra}</span></span>
            <span>चंद्र निरयण: <span className="text-white">{result.moonNirayana?.toFixed(2)}°</span></span>
          </div>
          <div className="space-y-1">
            {result.dashas?.map((d, i) => (
              <DashaRow key={i} node={d} depth={0} />
            ))}
          </div>
        </div>
      )}
    </ToolShell>
  );
}