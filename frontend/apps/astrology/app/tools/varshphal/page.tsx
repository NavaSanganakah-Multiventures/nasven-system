'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Frontend — Tajika Varshphal Studio
 * Rule 06 / Rule 12 compliant: Sub-250 lines.
 */

import { useState } from 'react';
import { useIstYearInput } from '@/lib/use-ist-year-input';
import ToolShell from '@/components/ToolShell';
import CitySearchInput from '@/components/CitySearchInput';
import { calcVarshphal } from '@/lib/tools';
import { Calendar, Sun, Award, Sparkles } from 'lucide-react';

export default function VarshphalToolPage() {
  const [birthYear, setBirthYear] = useState(1990);
  const [birthMonth, setBirthMonth] = useState(1);
  const [birthDay, setBirthDay] = useState(1);
  const [birthHour, setBirthHour] = useState(10);
  const [birthMinute, setBirthMinute] = useState(30);
  const [timezoneOffset, setTimezoneOffset] = useState(5.5);
  const targetYear = useIstYearInput();
  const [lat, setLat] = useState(28.6139);
  const [lon, setLon] = useState(77.209);
  const [city, setCity] = useState('New Delhi');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [data, setData] = useState<any>(null);

  const inputCls =
    'w-full rounded-lg border border-line-strong bg-surface/60 px-3 py-2 text-sm text-foreground outline-none focus:border-amber-500';

  const run = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetYear.valid) {
      setError('फलादेश वर्ष के लिए 1 या उससे अधिक की पूर्ण संख्या भरें।');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await calcVarshphal({
        birthYear,
        birthMonth,
        birthDay,
        birthHour,
        birthMinute,
        targetYear: targetYear.year,
        latitude: lat,
        longitude: lon,
        timezoneOffset,
      });
      if (res.success && res.data) {
        setData(res.data);
      } else {
        setError(res.error?.message || 'वर्षफल गणना विफल रही।');
      }
    } catch {
      setError('सर्वर से संपर्क नहीं हो सका।');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ToolShell
      title="ताजिक वर्षफल (Annual Solar Return)"
      subtitle="ताजिक नीलकण्ठी के अनुसार वार्षिक मुन्था, वर्षेश (Lord of the Year), ताजिक योग एवं महत्वपूर्ण सहम।"
    >
      <form action="#" onSubmit={run} className="mb-6 rounded-xl border border-line bg-surface/40 p-5 space-y-4">
        <div>
          <span className="mb-1 block text-xs text-muted">जन्म स्थान नगर:</span>
          <CitySearchInput
            selectedCityName={city}
            onSelect={(c) => {
              setLat(c.lat);
              setLon(c.lon);
              setCity(c.name);
            }}
          />
        </div>

        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <label className="block">
            <span className="mb-1 block text-xs text-muted">जन्म वर्ष</span>
            <input aria-label="जन्म वर्ष" type="number" className={inputCls} value={birthYear} onChange={(e) => setBirthYear(Number(e.target.value))} required />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-muted">जन्म माह</span>
            <input aria-label="जन्म माह" type="number" min={1} max={12} className={inputCls} value={birthMonth} onChange={(e) => setBirthMonth(Number(e.target.value))} required />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-muted">जन्म दिनांक</span>
            <input aria-label="जन्म दिनांक" type="number" min={1} max={31} className={inputCls} value={birthDay} onChange={(e) => setBirthDay(Number(e.target.value))} required />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-muted">जन्म समय (घंटा 0–23)</span>
            <input aria-label="जन्म समय (घंटा 0–23)" type="number" min={0} max={23} className={inputCls} value={birthHour} onChange={(e) => setBirthHour(Number(e.target.value))} required />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-muted">मिनट (0–59)</span>
            <input aria-label="मिनट (0–59)" type="number" min={0} max={59} className={inputCls} value={birthMinute} onChange={(e) => setBirthMinute(Number(e.target.value))} required />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-muted">टाइमज़ोन (IST = 5.5)</span>
            <input aria-label="टाइमज़ोन (IST = 5.5)" type="number" step="0.5" min={-12} max={14} className={inputCls} value={timezoneOffset} onChange={(e) => setTimezoneOffset(Number(e.target.value))} required />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-amber-400 font-semibold">फलादेश वर्ष (Target Year)</span>
            <input aria-label="फलादेश वर्ष (Target Year)" type="number" min={1} step={1} aria-invalid={!targetYear.valid} aria-describedby="varshphal-year-hint" className={inputCls} value={targetYear.value} onChange={(e) => targetYear.setValue(e.target.value)} required />
          </label>
        </div>

        <p id="varshphal-year-hint" className="text-xs text-text-soft">फलादेश वर्ष के लिए 1 या उससे अधिक की पूर्ण संख्या भरें।</p>

        <button
          type="submit"
          disabled={loading || !targetYear.valid}
          className="w-full rounded-lg bg-accent py-2.5 text-sm font-semibold text-accent-contrast transition hover:bg-accent-strong disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? 'वर्षफल निकाला जा रहा है…' : 'वर्षफल देखें'}
        </button>
      </form>

      {error && <p className="mb-6 text-sm text-red-400">{error}</p>}

      {data && (
        <div className="space-y-6">
          {/* Muntha & Varsheshwara Banner */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-line bg-surface/50 p-5">
              <span className="text-xs text-muted uppercase tracking-wider">मुन्था स्थिति</span>
              <h3 className="text-lg font-bold text-foreground mt-1">
                {data.muntha.munthaRashiName} (भाव {data.muntha.munthaHouse})
              </h3>
              <p className="mt-2 text-xs text-text-soft leading-relaxed">{data.muntha.prediction}</p>
            </div>

            <div className="rounded-xl border border-line bg-surface/50 p-5">
              <span className="text-xs text-muted uppercase tracking-wider">वर्षेश (Lord of the Year)</span>
              <h3 className="text-lg font-bold text-amber-300 mt-1">
                {data.varsheshwara.varsheshwara}
              </h3>
              <p className="mt-2 text-xs text-text-soft leading-relaxed">{data.varsheshwara.reason}</p>
            </div>
          </div>

          {/* Tajika Yogas */}
          {data.tajikaYogas?.length > 0 && (
            <div className="rounded-xl border border-line bg-surface/40 p-5">
              <h3 className="mb-3 flex items-center gap-2 font-semibold text-foreground">
                <Sparkles className="h-5 w-5 text-amber-400" /> सक्रिय ताजिक योग (Ithasala / Esharpha)
              </h3>
              <div className="space-y-3">
                {data.tajikaYogas.map((y: any, idx: number) => (
                  <div key={idx} className="rounded-lg border border-line bg-background/60 p-3 text-xs">
                    <div className="flex items-center justify-between font-semibold text-amber-300 mb-1">
                      <span>{y.name}</span>
                      <span className={`rounded px-2 py-0.5 text-[10px] ${y.isFavorable ? 'bg-emerald-950 text-emerald-300' : 'bg-red-950 text-red-300'}`}>
                        {y.isFavorable ? 'शुभ / कार्य सिद्धि' : 'प्रयास साध्य'}
                      </span>
                    </div>
                    <p className="text-text-soft">{y.meaning}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Sahams */}
          {data.sahams?.length > 0 && (
            <div className="rounded-xl border border-line bg-surface/40 p-5">
              <h3 className="mb-3 flex items-center gap-2 font-semibold text-foreground">
                <Award className="h-5 w-5 text-amber-400" /> ताजिक सहम बिंदु (Sensitive Lots)
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {data.sahams.map((s: any, idx: number) => (
                  <div key={idx} className="rounded-lg border border-line bg-background/60 p-3 text-xs">
                    <h4 className="font-semibold text-amber-300">{s.nameHindi}</h4>
                    <p className="text-muted mt-1">{s.rashiName} ({s.nirayana}°)</p>
                    <p className="text-[11px] text-muted mt-2">{s.significance}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </ToolShell>
  );
}

