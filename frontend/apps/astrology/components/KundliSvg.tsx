'use client';

// Astrology NASA — Kundli SVG renderer (north/south style + varga selector)
// SVG seedhe API (POST /chart/svg) se aata hai aur yahan display hota hai.

import { useState, useEffect } from 'react';
import { RefreshCw } from 'lucide-react';
import { fetchChartSvg } from '@/lib/tools';
import type { BirthInput } from '@/lib/types';

const VARGA_OPTIONS = ['D1', 'D2', 'D3', 'D4', 'D7', 'D9', 'D10', 'D12', 'D16', 'D20', 'D24', 'D27', 'D30', 'D40', 'D45', 'D60'];

function sanitizeSvgMarkup(raw: string): string {
  return raw
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?>[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '');
}

export default function KundliSvg({ input, varga: controlledVarga }: { input: BirthInput | null; varga?: string }) {
  const [style, setStyle] = useState<'north' | 'south'>('north');
  const [varga, setVarga] = useState('D1');
  const [result, setResult] = useState<{ key: string; svg: string; error: string } | null>(null);
  const activeVarga = controlledVarga || varga;

  const requestKey = input
    ? `${input.year}-${input.month}-${input.day}-${input.hour}-${input.minute}-${input.latitude}-${input.longitude}-${input.timezoneOffset}-${input.ayanamsa ?? ''}-${input.observerType ?? ''}-${input.calculationMode ?? ''}-${style}-${activeVarga}`
    : '';

  const loading = Boolean(input && result?.key !== requestKey);
  const svg = input && result?.key === requestKey ? result.svg : '';
  const error = input && result?.key === requestKey ? result.error : '';

  useEffect(() => {
    if (!input || result?.key === requestKey) return;
    let cancelled = false;

    fetchChartSvg({ ...input, style, varga: activeVarga }).then((res) => {
      if (cancelled) return;
      if (res.ok && res.svg.trimStart().startsWith('<svg')) {
        setResult({ key: requestKey, svg: sanitizeSvgMarkup(res.svg), error: '' });
      } else if (res.status === 401) {
        setResult({ key: requestKey, svg: '', error: 'कुंडली SVG देखने के लिए कृपया लॉगिन करें।' });
      } else {
        setResult({ key: requestKey, svg: '', error: 'कुंडली SVG प्राप्त नहीं हो सका — कृपया पुनः प्रयास करें।' });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [input, style, activeVarga, requestKey, result?.key]);

  return (
    <div className="rounded-xl border border-amber-500/20 bg-slate-900/40 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-amber-300">🕉️ कुंडली चक्र</h3>
        <div className="flex flex-wrap gap-2">
          <select
            value={style}
            onChange={(e) => setStyle(e.target.value as 'north' | 'south')}
            className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-slate-200"
          >
            <option value="north">उत्तर भारतीय शैली</option>
            <option value="south">दक्षिण भारतीय शैली</option>
          </select>
          {!controlledVarga && (
            <select
              value={varga}
              onChange={(e) => setVarga(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-slate-200"
            >
              {VARGA_OPTIONS.map((v) => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>
          )}
        </div>
      </div>

      {loading ? (
        <div className="flex h-64 items-center justify-center text-slate-400">
          <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> कुंडली बन रही है…
        </div>
      ) : svg ? (
        <div className="flex justify-center">
          <div
            className="kundli-svg-box"
            // SVG hamare apne API se aata hai (image/svg+xml) — trusted source
            dangerouslySetInnerHTML={{ __html: svg }}
          />
        </div>
      ) : (
        <div className="flex h-40 items-center justify-center text-sm text-slate-500">{error || 'गणना करने पर कुंडली यहाँ दिखेगी।'}</div>
      )}
    </div>
  );
}
