'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Frontend — Horary / Prashna Kundli Studio
 * Rule 06 / Rule 12 compliant: Sub-250 lines.
 */

import { useState } from 'react';
import ToolShell from '@/components/ToolShell';
import CitySearchInput from '@/components/CitySearchInput';
import { calcPrashna } from '@/lib/tools';
import { HelpCircle, CheckCircle, Clock } from 'lucide-react';

const CATEGORIES = [
  { id: 'career', label: '💼 आजीविका / नौकरी / पदोन्नति', house: 'दशम भाव' },
  { id: 'marriage', label: '💍 विवाह / प्रेम / साझेदारी', house: 'सप्तम भाव' },
  { id: 'wealth', label: '💰 धन / संपत्ति / व्यापारिक लाभ', house: 'द्वितीय व एकादश भाव' },
  { id: 'health', label: '🩺 स्वास्थ्य / रोग निवृत्ति', house: 'लग्न व षष्ठ भाव' },
  { id: 'general', label: '✨ अन्य सामान्य कार्य सिद्धि', house: 'लग्न भाव' },
];

export default function PrashnaToolPage() {
  const [category, setCategory] = useState<'career' | 'marriage' | 'health' | 'wealth' | 'general'>('career');
  const [lat, setLat] = useState(28.6139);
  const [lon, setLon] = useState(77.209);
  const [city, setCity] = useState('New Delhi');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<any>(null);

  const run = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await calcPrashna({
        questionCategory: category,
        latitude: lat,
        longitude: lon,
      });
      if (res.success && res.data) {
        setResult(res.data);
      } else {
        setError(res.error?.message || 'प्रश्न गणना विफल रही।');
      }
    } catch {
      setError('सर्वर से संपर्क नहीं हो सका।');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ToolShell
      title="तात्कालिक प्रश्न कुंडली (Horary Astrology)"
      subtitle="जिस क्षण मन में प्रश्न उत्पन्न हुआ हो, उस क्षण के ग्रह गोचर से कार्य सिद्धि एवं फल विचार।"
    >
      <div className="mb-6 rounded-xl border border-line bg-surface/40 p-5 space-y-4">
        <div>
          <span className="mb-1 block text-xs text-muted">प्रश्न कर्ता का वर्तमान स्थान:</span>
          <CitySearchInput
            selectedCityName={city}
            onSelect={(c) => {
              setLat(c.lat);
              setLon(c.lon);
              setCity(c.name);
            }}
          />
        </div>

        <div>
          <span className="mb-2 block text-xs font-semibold text-text-soft">प्रश्न का विषय चुनें:</span>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id as any)}
                className={`flex items-center justify-between rounded-lg border p-3 text-left text-xs transition ${
                  category === c.id
                    ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
                    : 'border-line bg-background/40 text-muted hover:border-line-strong hover:text-foreground'
                }`}
              >
                <span>{c.label}</span>
                <span className="text-[10px] text-muted font-mono">{c.house}</span>
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={run}
          disabled={loading}
          className="w-full rounded-lg bg-accent py-2.5 text-sm font-semibold text-accent-contrast transition hover:bg-accent-strong disabled:opacity-50"
        >
          {loading ? 'प्रश्न लग्न निकाला जा रहा है…' : 'तत्काल प्रश्न विचार करें'}
        </button>
      </div>

      {error && <p className="mb-6 text-sm text-red-400">{error}</p>}

      {result && (
        <div className="rounded-xl border border-amber-500/30 bg-surface/60 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
            <div>
              <span className="text-xs uppercase text-muted">कार्य भाव</span>
              <h3 className="text-lg font-bold text-foreground">{result.karyaBhava}</h3>
            </div>
            <div className="text-right">
              <span className="text-xs uppercase text-muted">प्रश्न लग्न राशि</span>
              <p className="text-sm font-semibold text-amber-400 font-mono">राशि क्रमांक: {result.prashnaLagnaRashi}</p>
            </div>
          </div>

          <div className="rounded-lg bg-emerald-950/20 border border-emerald-500/30 p-4">
            <h4 className="flex items-center gap-2 font-semibold text-emerald-300 text-sm mb-1">
              <CheckCircle className="h-4 w-4" /> ज्योतिषीय फलादेश
            </h4>
            <p className="text-xs text-foreground leading-relaxed">{result.prediction}</p>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-muted">
            <Clock className="h-3.5 w-3.5" />
            प्रश्न काल: {new Date(result.prashnaTimeUTC).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} (IST)
          </div>
        </div>
      )}
    </ToolShell>
  );
}

