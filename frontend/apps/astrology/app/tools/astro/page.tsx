'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Frontend — Comprehensive Kundli & Planetary Workstation
 * Rule 06 / Rule 12 compliant: Sub-250 lines.
 */

import { useState } from 'react';
import dynamic from 'next/dynamic';
import ToolShell from '@/components/ToolShell';
import QueryBirthForm from '@/components/QueryBirthForm';
const KundliSvg = dynamic(() => import('@/components/KundliSvg'), { ssr: false, loading: () => <div className="h-64 animate-pulse rounded-xl bg-slate-900/40" /> });
const ShadbalaVisualizer = dynamic(() => import('@/components/ShadbalaVisualizer'), { ssr: false, loading: () => <div className="h-64 animate-pulse rounded-xl bg-slate-900/40" /> });
import { calcAstro, calcShadbala, calcBhavachalit } from '@/lib/tools';
import type { AstroResult, BirthInput } from '@/lib/types';
import { Orbit, Award, Compass, Table } from 'lucide-react';

const ORDER = [
  'lagna', 'sun', 'moon', 'mars', 'mercury',
  'jupiter', 'venus', 'saturn', 'rahu', 'ketu',
  'uranus', 'neptune', 'pluto',
];

export default function AstroToolPage() {
  const [activeTab, setActiveTab] = useState<'chart' | 'planets' | 'shadbala' | 'bhava'>('chart');
  const [result, setResult] = useState<AstroResult | null>(null);
  const [shadbalaData, setShadbalaData] = useState<any>(null);
  const [bhavaData, setBhavaData] = useState<any>(null);
  const [input, setInput] = useState<BirthInput | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const run = async (birth: BirthInput) => {
    setLoading(true);
    setError('');
    setInput(birth);

    try {
      const [astroRes, shadRes, bhavaRes] = await Promise.all([
        calcAstro(birth),
        calcShadbala(birth),
        calcBhavachalit(birth),
      ]);

      if (astroRes.success && astroRes.data) {
        setResult(astroRes.data);
      } else {
        setError(astroRes.error?.message || 'कुंडली गणना विफल रही।');
      }

      if (shadRes.success && shadRes.data) {
        setShadbalaData(shadRes.data);
      }

      if (bhavaRes.success && bhavaRes.data) {
        setBhavaData(bhavaRes.data);
      }
    } catch {
      setError('सर्वर से संपर्क नहीं हो सका।');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ToolShell
      title="संपूर्ण जन्मपत्रिका एवं ग्रह स्पष्ट"
      subtitle="लग्न व षोडशवर्ग चक्र, ग्रह स्पष्ट भोगांश, 6-बल षड्बल विश्लेषण एवं भाव चलित सन्धियां।"
    >
      <div className="mb-6 rounded-xl border border-slate-800 bg-slate-900/40 p-5">
        <QueryBirthForm onSubmit={run} loading={loading} />
        {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
      </div>

      {result && input && (
        <div className="space-y-6">
          {/* Workstation Tab Switcher */}
          <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-2">
            {[
              { id: 'chart', label: '🕉️ लग्न चक्र (SVG)', icon: Orbit },
              { id: 'planets', label: 'ग्रह स्पष्ट (Planets)', icon: Table },
              { id: 'shadbala', label: 'षड्बल बल (Shadbala)', icon: Award },
              { id: 'bhava', label: 'भाव चलित (Bhava Chalit)', icon: Compass },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition ${
                  activeTab === tab.id
                    ? 'bg-amber-500 text-accent-contrast'
                    : 'bg-slate-900/60 text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <tab.icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            ))}
          </div>

          {/* Tab 1: Chart */}
          {activeTab === 'chart' && <KundliSvg input={input} />}

          {/* Tab 2: Planetary Positions Table */}
          {activeTab === 'planets' && (
            <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/40">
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
                        <td className="px-4 py-2.5 font-mono text-xs text-slate-300">
                          {p.nirayana?.toFixed(2)}°
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <p className="px-4 py-2 text-xs text-slate-500">
                अयनांश: {result.ayanamsa?.name} ({result.ayanamsa?.value?.toFixed(4)}°) • जूलियन दिवस: {result.julianDay?.toFixed(2)}
              </p>
            </div>
          )}

          {/* Tab 3: Shadbala Visualizer */}
          {activeTab === 'shadbala' && shadbalaData && (
            <ShadbalaVisualizer data={shadbalaData} />
          )}

          {/* Tab 4: Bhava Chalit */}
          {activeTab === 'bhava' && bhavaData && (
            <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/40 p-4">
              <h3 className="mb-3 text-sm font-semibold text-white">श्रीपति / प्लेसिडस भाव चलित सन्धियां</h3>
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2 px-3">भाव</th>
                    <th className="py-2 px-3">भाव मध्य (Cusp)</th>
                    <th className="py-2 px-3">स्थित ग्रह</th>
                  </tr>
                </thead>
                <tbody>
                  {bhavaData.map((b: any) => (
                    <tr key={b.house} className="border-b border-slate-800/40">
                      <td className="py-2.5 px-3 font-medium text-amber-300">भाव {b.house}</td>
                      <td className="py-2.5 px-3 font-mono text-slate-300">{b.cusp?.toFixed(2)}°</td>
                      <td className="py-2.5 px-3 text-slate-300">
                        {b.planets?.length > 0
                          ? b.planets.map((pl: any) => `${pl.name} (${pl.degree?.toFixed(1) ?? '—'}°)`).join(', ')
                          : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </ToolShell>
  );
}
