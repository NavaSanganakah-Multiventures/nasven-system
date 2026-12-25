'use client';

// Astrology NASA — Transit/Gochar/Sankranti tool

import { useState } from 'react';
import { useIstYearInput } from '@/lib/use-ist-year-input';
import ToolShell from '@/components/ToolShell';
import ResearchOutputNotice from '@/components/ResearchOutputNotice';
import BirthDetailsForm from '@/components/BirthDetailsForm';
import { calcGochar, calcTransit, calcSankranti } from '@/lib/tools';
import type { GocharResult, BirthInput } from '@/lib/types';

const RASHI_NAMES = ['मेष', 'वृषभ', 'मिथुन', 'कर्क', 'सिंह', 'कन्या', 'तुला', 'वृश्चिक', 'धनु', 'मकर', 'कुंभ', 'मीन'];

interface TransitHit {
  planet: string;
  targetName: string;
  timestampUTC: string;
  timestampIST: string;
}

export default function TransitToolPage() {
  const [gochar, setGochar] = useState<GocharResult | null>(null);
  const [transit, setTransit] = useState<TransitHit | null>(null);
  const [sankranti, setSankranti] = useState<{ rashiName: string; timestampUTC: string } | null>(null);

  const [transitPlanet, setTransitPlanet] = useState('moon');
  const [transitRashi, setTransitRashi] = useState(0);
  const transitYear = useIstYearInput();

  const sankYear = useIstYearInput();
  const [sankRashi, setSankRashi] = useState(9);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const inputCls =
    'rounded-lg border border-line-strong bg-surface/60 px-3 py-2 text-sm text-foreground outline-none focus:border-amber-500';

  const runGochar = async (birth: BirthInput) => {
    setLoading(true);
    setError('');
    const res = await calcGochar(birth);
    setLoading(false);
    if (res.success && res.data) setGochar(res.data);
    else setError(res.error?.message || 'गोचर गणना विफल रही।');
  };

  const runTransit = async () => {
    if (!transitYear.valid) return;
    setLoading(true);
    setError('');
    const res = await calcTransit({ planet: transitPlanet, rashiIndex: transitRashi, startYear: transitYear.year }, 'rashi');
    setLoading(false);
    if (res.success && res.data) setTransit(res.data);
    else setError(res.error?.message || 'गोचर प्रवेश खोज विफल रही।');
  };

  const runSankranti = async () => {
    if (!sankYear.valid) return;
    setLoading(true);
    setError('');
    const res = await calcSankranti({ year: sankYear.year, rashiIndex: sankRashi });
    setLoading(false);
    if (res.success && res.data) setSankranti(res.data);
    else setError(res.error?.message || 'संक्रांति खोज विफल रही।');
  };

  return (
    <ToolShell
      title="गोचर व संक्रांति"
      subtitle="जन्म कुंडली से गोचर फल, ग्रह राशि-प्रवेश का सटीक समय, और सौर संक्रांति।"
      showResearchNotice={false}
    >
      <div className="mb-6 rounded-xl border border-line bg-surface/40 p-5">
        <h2 className="mb-3 text-sm font-semibold text-amber-300">1️⃣ गोचर (वर्तमान ग्रह बनाम जन्म लग्न/चंद्र)</h2>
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

      <div className="mb-8 rounded-xl border border-line bg-surface/40 p-5">
        <h2 className="mb-3 text-sm font-semibold text-amber-300">2️⃣ ग्रह राशि-प्रवेश (सटीक समय खोज)</h2>
        <div className="flex flex-wrap gap-3">
          <select aria-label="ग्रह" className={inputCls} value={transitPlanet} onChange={(e) => setTransitPlanet(e.target.value)}>
            <option value="sun">सूर्य</option>
            <option value="moon">चंद्र</option>
            <option value="mars">मंगल</option>
            <option value="mercury">बुध</option>
            <option value="jupiter">गुरु</option>
            <option value="venus">शुक्र</option>
            <option value="saturn">शनि</option>
          </select>
          <select aria-label="राशि" className={inputCls} value={transitRashi} onChange={(e) => setTransitRashi(Number(e.target.value))}>
            {RASHI_NAMES.map((r, i) => (
              <option key={i} value={i}>{r} ({i + 1})</option>
            ))}
          </select>
          <input type="number" aria-label="ग्रह प्रवेश वर्ष" min={1} step={1} required aria-invalid={!transitYear.valid} aria-describedby="transit-year-hint" className={inputCls} value={transitYear.value} onChange={(e) => transitYear.setValue(e.target.value)} />
          <button type="button" onClick={runTransit} disabled={loading || !transitYear.valid} className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-accent-contrast hover:bg-accent-strong disabled:cursor-not-allowed disabled:opacity-50">
            प्रवेश काल खोजें
          </button>
        </div>
        <p id="transit-year-hint" className="mt-2 text-xs text-text-soft">वर्ष के लिए 1 या उससे अधिक की पूर्ण संख्या भरें।</p>
        {transit && (
          <div className="mt-3 space-y-3">
            <p className="text-sm text-text-soft">
              <span className="font-medium text-foreground">{transit.planet}</span> का{' '}
              <span className="text-amber-300">{transit.targetName}</span> में प्रवेश:{' '}
              <span className="text-emerald-300">{new Date(transit.timestampUTC).toLocaleString('en-IN')}</span>{' '}
              <span className="text-muted">({transit.timestampIST})</span>
            </p>
            <ResearchOutputNotice className="mt-0" />
          </div>
        )}
      </div>

      <div className="rounded-xl border border-line bg-surface/40 p-5">
        <h2 className="mb-3 text-sm font-semibold text-amber-300">3️⃣ सौर संक्रांति</h2>
        <div className="flex flex-wrap gap-3">
          <input type="number" aria-label="संक्रांति वर्ष" min={1} step={1} required aria-invalid={!sankYear.valid} aria-describedby="sankranti-year-hint" className={inputCls} value={sankYear.value} onChange={(e) => sankYear.setValue(e.target.value)} />
          <select aria-label="संक्रांति राशि" className={inputCls} value={sankRashi} onChange={(e) => setSankRashi(Number(e.target.value))}>
            {RASHI_NAMES.map((r, i) => (
              <option key={i} value={i}>{r} संक्रांति</option>
            ))}
          </select>
          <button type="button" onClick={runSankranti} disabled={loading || !sankYear.valid} className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-accent-contrast hover:bg-accent-strong disabled:cursor-not-allowed disabled:opacity-50">
            संक्रांति काल खोजें
          </button>
        </div>
        <p id="sankranti-year-hint" className="mt-2 text-xs text-text-soft">वर्ष के लिए 1 या उससे अधिक की पूर्ण संख्या भरें।</p>
        {sankranti && (
          <div className="mt-3 space-y-3">
            <p className="text-sm text-text-soft">
              <span className="text-amber-300">{sankranti.rashiName}</span> संक्रांति:{' '}
              <span className="text-emerald-300">{new Date(sankranti.timestampUTC).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</span>
            </p>
            <ResearchOutputNotice className="mt-0" />
          </div>
        )}
      </div>
    </ToolShell>
  );
}