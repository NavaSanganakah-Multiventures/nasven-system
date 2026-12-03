'use client';

import { useState, useEffect, useRef } from 'react';
import ToolShell from '@/components/ToolShell';
import { calcAdvancedMuhurta } from '@/lib/tools';
import type { AdvancedMuhurtaData, ChoghadiyaSlot } from '@/lib/server-daily';
import { Sun, Moon } from 'lucide-react';

function isValidMuhurtaData(val: unknown): val is AdvancedMuhurtaData {
  if (!val || typeof val !== 'object') return false;
  const obj = val as Record<string, unknown>;
  return (
    typeof obj.sunrise === 'string' &&
    typeof obj.sunset === 'string' &&
    Boolean(obj.timings && typeof obj.timings === 'object') &&
    Array.isArray(obj.dayChoghadiya)
  );
}

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return iso;
  }
}

function ChoghadiyaColumn({
  title,
  icon,
  slots,
}: {
  title: string;
  icon: React.ReactNode;
  slots: ChoghadiyaSlot[];
}) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-5">
      <h2 className="mb-3 flex items-center gap-2 font-semibold text-white">
        {icon} {title}
      </h2>
      <div className="space-y-2">
        {slots.map((slot) => (
          <div
            key={`${slot.name}-${slot.startTime}`}
            className={`flex items-center justify-between rounded-lg p-2.5 text-xs ${
              slot.isAuspicious
                ? 'border border-emerald-500/30 bg-emerald-950/20 text-emerald-200'
                : 'border border-slate-800 bg-slate-950/40 text-slate-300'
            }`}
          >
            <span className="font-medium">
              {slot.name} ({slot.ruler})
            </span>
            <span className="font-mono text-slate-400">
              {formatTime(slot.startTime)} - {formatTime(slot.endTime)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function ChoghadiyaToolClient({
  initialData,
  istDateLabel,
  istIsoDate,
  istYear,
  istMonth,
  istDay,
}: {
  initialData: AdvancedMuhurtaData | null;
  istDateLabel: string;
  istIsoDate: string;
  istYear: number;
  istMonth: number;
  istDay: number;
}) {
  const [selectedDate, setSelectedDate] = useState(istIsoDate);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [data, setData] = useState<AdvancedMuhurtaData | null>(initialData);
  const reqIdRef = useRef(0);

  const run = async (params: { year: number; month: number; day: number }) => {
    const reqId = ++reqIdRef.current;
    setLoading(true);
    setError('');
    try {
      const res = await calcAdvancedMuhurta(params);
      if (reqId !== reqIdRef.current) return;
      if (res.success && isValidMuhurtaData(res.data)) {
        setData(res.data);
      } else {
        setError(res.error?.message || 'गणना विफल रही।');
      }
    } catch {
      if (reqId === reqIdRef.current) setError('सर्वर से संपर्क नहीं हो सका।');
    } finally {
      if (reqId === reqIdRef.current) setLoading(false);
    }
  };

  useEffect(() => {
    if (initialData) return;
    let cancelled = false;
    calcAdvancedMuhurta({ year: istYear, month: istMonth, day: istDay })
      .then((res) => {
        if (!cancelled && res.success && isValidMuhurtaData(res.data)) {
          setData(res.data);
        } else if (!cancelled) {
          setError(res.error?.message || 'दैनिक चौघड़िया लोड नहीं हो सका।');
        }
      })
      .catch(() => {
        if (!cancelled) setError('दैनिक चौघड़िया लोड नहीं हो सका।');
      });
    return () => {
      cancelled = true;
    };
  }, [initialData, istYear, istMonth, istDay]);

  return (
    <ToolShell
      title={`आज का चौघड़िया, होरा एवं मुहूर्त — ${istDateLabel}`}
      subtitle="सूर्योदय से सूर्यास्त तक दिन व रात्रि के चौघड़िया (अमृत, शुभ, लाभ, चर, काल), राहुकाल एवं अभिजीत मुहूर्त (दैनिक IST अपडेट)।"
    >
      <div className="mb-6 flex flex-wrap items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/40 p-4">
        <label htmlFor="choghadiya-date" className="text-xs text-slate-400">
          दिनांक:
        </label>
        <input
          id="choghadiya-date"
          type="date"
          value={selectedDate}
          onChange={(e) => {
            const val = e.target.value;
            setSelectedDate(val);
            const [y, m, d] = val.split('-').map(Number);
            if (y && m && d) {
              run({ year: y, month: m, day: d });
            }
          }}
          className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-white"
        />
        {loading && <span className="text-xs text-amber-400">गणना प्रगति पर है...</span>}
      </div>

      {error && <p className="mb-4 text-sm text-red-400">{error}</p>}

      {data && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
              <span className="text-xs text-slate-400">सूर्योदय एवं सूर्यास्त</span>
              <p className="mt-1 font-semibold text-white">
                🌅 {formatTime(data.sunrise)} — 🌇 {formatTime(data.sunset)}
              </p>
            </div>
            <div className="rounded-xl border border-amber-500/30 bg-amber-950/20 p-4">
              <span className="text-xs text-amber-400">अभिजीत मुहूर्त (सर्वशुभ)</span>
              <p className="mt-1 font-semibold text-amber-300">
                {formatTime(data.timings.abhijitMuhurta.start)} - {formatTime(data.timings.abhijitMuhurta.end)}
              </p>
            </div>
            <div className="rounded-xl border border-red-500/30 bg-red-950/20 p-4">
              <span className="text-xs text-red-400">राहु काल (वर्जित समय)</span>
              <p className="mt-1 font-semibold text-red-300">
                {formatTime(data.timings.rahuKaal.start)} - {formatTime(data.timings.rahuKaal.end)}
              </p>
            </div>
            <div className="rounded-xl border border-purple-500/30 bg-purple-950/20 p-4">
              <span className="text-xs text-purple-400">ब्रह्म मुहूर्त (साधना काल)</span>
              <p className="mt-1 font-semibold text-purple-300">
                {formatTime(data.timings.brahmaMuhurta.start)} - {formatTime(data.timings.brahmaMuhurta.end)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <ChoghadiyaColumn
              title="दिन का चौघड़िया (Day Choghadiya)"
              icon={<Sun className="h-5 w-5 text-amber-400" />}
              slots={data.dayChoghadiya || []}
            />
            <ChoghadiyaColumn
              title="रात्रि का चौघड़िया (Night Choghadiya)"
              icon={<Moon className="h-5 w-5 text-indigo-400" />}
              slots={data.nightChoghadiya || []}
            />
          </div>
        </div>
      )}
    </ToolShell>
  );
}
