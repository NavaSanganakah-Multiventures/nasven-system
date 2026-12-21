'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Frontend — Comprehensive Kundli & Planetary Workstation
 * Rule 06 / Rule 12 compliant: Sub-250 lines.
 */

import { Suspense, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import ToolShell from '@/components/ToolShell';
import QueryBirthForm from '@/components/QueryBirthForm';
const KundliSvg = dynamic(() => import('@/components/KundliSvg'), { ssr: false, loading: () => <div className="h-64 animate-pulse rounded-xl bg-surface-2" /> });
const ShadbalaVisualizer = dynamic(() => import('@/components/ShadbalaVisualizer'), { ssr: false, loading: () => <div className="h-64 animate-pulse rounded-xl bg-surface-2" /> });
import { calcAstro, calcShadbala, calcBhavachalit } from '@/lib/tools';
import { parseBirthFromSearch } from '@/lib/birth-query';
import type { AstroResult, BirthInput } from '@/lib/types';
import { Orbit, Award, Compass, Table, ArrowRight, PhoneCall } from 'lucide-react';

const ORDER = [
  'lagna', 'sun', 'moon', 'mars', 'mercury',
  'jupiter', 'venus', 'saturn', 'rahu', 'ketu',
  'uranus', 'neptune', 'pluto',
];

function AstroToolPageInner() {
  const [activeTab, setActiveTab] = useState<'chart' | 'planets' | 'shadbala' | 'bhava'>('chart');
  const [result, setResult] = useState<AstroResult | null>(null);
  const [shadbalaData, setShadbalaData] = useState<any>(null);
  const [bhavaData, setBhavaData] = useState<any>(null);
  const [input, setInput] = useState<BirthInput | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const resultsRef = useRef<HTMLDivElement | null>(null);
  const searchParams = useSearchParams();
  const autoRan = useRef(false);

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
        requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
      } else {
        setError(astroRes.error?.message || 'कुंडली गणना विफल रही।');
      }
      if (shadRes.success && shadRes.data) setShadbalaData(shadRes.data);
      if (bhavaRes.success && bhavaRes.data) setBhavaData(bhavaRes.data);
    } catch {
      setError('सर्वर से संपर्क नहीं हो सका। कृपया थोड़ा बाद फिर प्रयास करें।');
    } finally {
      setLoading(false);
    }
  };

  // Instant kundali: when the page is opened with dob/tob/lat/lon/tz query params
  // (e.g. from the home quick form), auto-run once so the user sees the chart immediately.
  useEffect(() => {
    if (autoRan.current) return;
    const { initial } = parseBirthFromSearch((k) => searchParams.get(k));
    if (initial?.year && initial?.month && initial?.day) {
      autoRan.current = true;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-shot auto-run from URL params
      void run(initial as BirthInput);
    }
  }, [searchParams]);

  return (
    <ToolShell
      title="संपूर्ण जन्मपत्रिका एवं ग्रह स्पष्ट"
      subtitle="जन्म विवरण भरें और तुरंत अपनी कुंडली, ग्रह स्थिति, षड्बल व भाव चलित देखें।"
    >
      <div className="mb-6 rounded-xl border border-line bg-surface p-5">
        <QueryBirthForm onSubmit={run} loading={loading} />
        {error && <p className="mt-3 text-sm text-danger" role="alert">{error}</p>}
      </div>

      {loading && !result && (
        <div className="rounded-xl border border-line bg-surface p-6 text-sm text-muted" aria-live="polite">
          कुंडली तैयार हो रही है…
        </div>
      )}

      {result && input && (
        <div ref={resultsRef} className="space-y-6 scroll-mt-4">
          {/* Workstation Tab Switcher */}
          <div className="flex flex-wrap gap-2 border-b border-line pb-2">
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
                    ? 'bg-accent text-accent-contrast'
                    : 'bg-surface-2 text-muted hover:bg-line hover:text-foreground'
                }`}
              >
                <tab.icon className="h-3.5 w-3.5" aria-hidden="true" />
                {tab.label}
              </button>
            ))}
          </div>

          {/* Tab 1: Chart */}
          {activeTab === 'chart' && <KundliSvg input={input} />}

          {/* Tab 2: Planetary Positions Table */}
          {activeTab === 'planets' && (
            <div className="overflow-x-auto rounded-xl border border-line bg-surface">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead>
                  <tr className="border-b border-line text-xs uppercase text-muted">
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
                      <tr key={key} className="border-b border-line/60 hover:bg-surface-2">
                        <td className="px-4 py-2.5 font-medium text-foreground">{p.name}</td>
                        <td className="px-4 py-2.5 text-accent">
                          {p.rashiName} <span className="text-muted">({p.rashi})</span>
                        </td>
                        <td className="px-4 py-2.5 text-muted">
                          {p.nakshatraName} <span className="text-muted">— {p.nakshatra_swami}</span>
                        </td>
                        <td className="px-4 py-2.5 text-muted">{p.bhav}</td>
                        <td className="px-4 py-2.5 font-mono text-xs text-muted">
                          {p.nirayana?.toFixed(2)}°
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <p className="px-4 py-2 text-xs text-muted">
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
            <div className="overflow-x-auto rounded-xl border border-line bg-surface p-4">
              <h3 className="mb-3 text-sm font-semibold text-foreground">श्रीपति / प्लेसिडस भाव चलित सन्धियां</h3>
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-line text-muted">
                    <th className="py-2 px-3">भाव</th>
                    <th className="py-2 px-3">भाव मध्य (Cusp)</th>
                    <th className="py-2 px-3">स्थित ग्रह</th>
                  </tr>
                </thead>
                <tbody>
                  {bhavaData.map((b: any) => (
                    <tr key={b.house} className="border-b border-line/60">
                      <td className="py-2.5 px-3 font-medium text-accent">भाव {b.house}</td>
                      <td className="py-2.5 px-3 font-mono text-muted">{b.cusp?.toFixed(2)}°</td>
                      <td className="py-2.5 px-3 text-muted">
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

          <div className="flex flex-col justify-between gap-4 rounded-xl border border-accent-border bg-accent-soft p-5 sm:flex-row sm:items-center">
            <div>
              <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <PhoneCall className="h-4 w-4 text-accent" aria-hidden="true" />
                इस कुंडली पर विशेषज्ञ से परामर्श चाहिए?
              </p>
              <p className="mt-1 text-xs text-muted">अपनी जन्म कुंडली के आधार पर सत्यापित आचार्य से व्यक्तिगत मार्गदर्शन लें।</p>
            </div>
            <Link
              href="https://consult.astro.nasven.com"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-accent-contrast transition hover:bg-accent-pressed"
            >
              परामर्श बुक करें <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      )}
    </ToolShell>
  );
}

export default function AstroToolPage() {
  return (
    <Suspense fallback={<ToolShell title="संपूर्ण जन्मपत्रिका एवं ग्रह स्पष्ट" subtitle="जन्म विवरण भरें और तुरंत अपनी कुंडली देखें।"><div className="rounded-xl border border-line bg-surface p-6 text-sm text-muted">लोड हो रहा है…</div></ToolShell>}>
      <AstroToolPageInner />
    </Suspense>
  );
}
