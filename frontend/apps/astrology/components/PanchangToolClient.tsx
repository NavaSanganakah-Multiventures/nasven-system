'use client';

import { useState, type ReactNode } from 'react';
import { CalendarDays, Compass, Moon, Sunrise, Sun } from 'lucide-react';
import ToolShell from '@/components/ToolShell';
import PanchangDateForm, { type PanchangQuery } from '@/components/PanchangDateForm';
import { calcPublicPanchang } from '@/lib/tools';
import type { PanchangResult } from '@/lib/types';

function fmtTime(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function fmtHindiDate(isoDate: string): string {
  return new Intl.DateTimeFormat('hi-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(`${isoDate}T12:00:00+05:30`));
}

const CARD = 'rounded-xl border border-line bg-surface/70 p-5';

export default function PanchangToolClient({
  initialResult,
  istDateLabel,
  istIsoDate,
  children,
}: {
  initialResult: PanchangResult | null;
  istDateLabel: string;
  istIsoDate: string;
  children?: ReactNode;
}) {
  const [result, setResult] = useState<PanchangResult | null>(initialResult);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [displayLabel, setDisplayLabel] = useState(`${istDateLabel} • नई दिल्ली`);

  const run = async (query: PanchangQuery) => {
    setLoading(true);
    setError('');
    try {
      const res = await calcPublicPanchang({
        date: query.isoDate,
        lat: query.city.lat,
        lon: query.city.lon,
        tz: query.city.tz,
      });
      if (res.success && res.data) {
        setResult(res.data);
        setDisplayLabel(`${fmtHindiDate(query.isoDate)} • ${query.city.nameHindi}`);
      } else {
        setError(res.error?.message || 'पंचांग गणना विफल रही। कृपया पुनः प्रयास करें।');
      }
    } catch {
      setError('सार्वजनिक पंचांग सेवा से संपर्क नहीं हो सका।');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ToolShell
      title={`आज का वैदिक पंचांग — ${istDateLabel}`}
      subtitle="तिथि, नक्षत्र, योग, करण, वार, सूर्योदय एवं सूर्यास्त — किसी भी दिनांक और शहर के लिए, बिना लॉगिन।"
    >
      <div className="mb-6 rounded-xl border border-line bg-surface/70 p-5">
        <PanchangDateForm onSubmit={run} loading={loading} defaultIsoDate={istIsoDate} />
        {error ? (
          <p role="alert" className="mt-3 text-sm text-red-500">
            {error}
          </p>
        ) : null}
      </div>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
          प्रदर्शित: <span className="font-medium text-foreground">{displayLabel}</span>
        </span>
        <span className="rounded-full border border-accent/30 bg-accent/10 px-2.5 py-0.5 font-medium text-accent">
          सार्वजनिक एवं निःशुल्क
        </span>
      </div>

      {result ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-live="polite">
          <article className={CARD}>
            <h2 className="mb-1 flex items-center gap-1.5 text-sm font-semibold text-accent">
              <Sun className="h-4 w-4" aria-hidden="true" /> तिथि
            </h2>
            <p className="text-2xl font-bold text-foreground">{result.tithi.name}</p>
            <p className="text-sm text-muted">{result.tithi.paksha}</p>
            <p className="mt-2 text-xs text-muted">समाप्ति: {fmtTime(result.tithi.endTime)}</p>
          </article>

          <article className={CARD}>
            <h2 className="mb-1 flex items-center gap-1.5 text-sm font-semibold text-accent">
              <Moon className="h-4 w-4" aria-hidden="true" /> नक्षत्र
            </h2>
            <p className="text-2xl font-bold text-foreground">{result.nakshatra.name}</p>
            <p className="text-sm text-muted">भोग: {result.nakshatra.percentage}</p>
            <p className="mt-2 text-xs text-muted">समाप्ति: {fmtTime(result.nakshatra.endTime)}</p>
          </article>

          <article className={CARD}>
            <h2 className="mb-1 flex items-center gap-1.5 text-sm font-semibold text-accent">
              <Compass className="h-4 w-4" aria-hidden="true" /> योग
            </h2>
            <p className="text-2xl font-bold text-foreground">{result.yoga.name}</p>
            <p className="mt-2 text-xs text-muted">समाप्ति: {fmtTime(result.yoga.endTime)}</p>
          </article>

          <article className={CARD}>
            <h2 className="mb-1 flex items-center gap-1.5 text-sm font-semibold text-accent">
              <Compass className="h-4 w-4" aria-hidden="true" /> करण
            </h2>
            <p className="text-2xl font-bold text-foreground">{result.karana.name}</p>
            <p className="mt-2 text-xs text-muted">समाप्ति: {fmtTime(result.karana.endTime)}</p>
          </article>

          <article className={CARD}>
            <h2 className="mb-1 flex items-center gap-1.5 text-sm font-semibold text-accent">
              <CalendarDays className="h-4 w-4" aria-hidden="true" /> वार
            </h2>
            <p className="text-2xl font-bold text-foreground">{result.vaar.name}</p>
            <p className="mt-2 text-xs text-muted">वैदिक वार गणना</p>
          </article>

          <article className={CARD}>
            <h2 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-accent">
              <Sunrise className="h-4 w-4" aria-hidden="true" /> दैनिक समय
            </h2>
            <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
              <dt className="text-muted">सूर्योदय</dt>
              <dd className="text-foreground">{fmtTime(result.dailyTiming.sunrise)}</dd>
              <dt className="text-muted">सूर्यास्त</dt>
              <dd className="text-foreground">{fmtTime(result.dailyTiming.sunset)}</dd>
              <dt className="text-muted">चंद्रोदय</dt>
              <dd className="text-foreground">{fmtTime(result.dailyTiming.moonrise)}</dd>
              <dt className="text-muted">चंद्रास्त</dt>
              <dd className="text-foreground">{fmtTime(result.dailyTiming.moonset)}</dd>
            </dl>
          </article>
        </div>
      ) : (
        <div className={`${CARD} text-center text-sm text-muted`}>
          आज का पंचांग अभी उपलब्ध नहीं है। ऊपर से दिनांक चुनकर पुनः प्रयास करें।
        </div>
      )}

      {children}
    </ToolShell>
  );
}
