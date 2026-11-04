'use client';

import { useState, useEffect } from 'react';
import ToolShell from '@/components/ToolShell';
import { calcAdvancedMuhurta } from '@/lib/tools';
import { Sun, Moon, Clock, ShieldCheck, AlertCircle } from 'lucide-react';

export default function ChoghadiyaToolPage() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [data, setData] = useState<any>(null);

  const now = new Date();
  const [dateInput, setDateInput] = useState({
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    day: now.getDate(),
  });

  const run = async (params = dateInput) => {
    setLoading(true);
    setError('');
    try {
      const res = await calcAdvancedMuhurta(params);
      if (res.success && res.data) {
        setData(res.data);
      } else {
        setError(res.error?.message || 'गणना विफल रही।');
      }
    } catch {
      setError('सर्वर से संपर्क नहीं हो सका।');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    run();
  }, []);

  const formatTime = (iso: string) => {
    try {
      return new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
    } catch {
      return iso;
    }
  };

  return (
    <ToolShell
      title="दैनिक चौघड़िया, होरा एवं शुभ-अशुभ मुहूर्त"
      subtitle="सूर्योदय से सूर्यास्त तक दिन व रात्रि के चौघड़िया (अमृत, शुभ, लाभ, चर, काल), 24 होरा एवं राहुकाल/अभिजीत मुहूर्त।"
    >
      <div className="mb-6 flex flex-wrap items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/40 p-4">
        <label className="text-xs text-slate-400">दिनांक:</label>
        <input
          type="date"
          defaultValue={now.toISOString().split('T')[0]}
          onChange={(e) => {
            const [y, m, d] = e.target.value.split('-').map(Number);
            if (y && m && d) {
              const updated = { year: y, month: m, day: d };
              setDateInput(updated);
              run(updated);
            }
          }}
          className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-white"
        />
        {loading && <span className="text-xs text-amber-400">गणना प्रगति पर है...</span>}
      </div>

      {error && <p className="mb-4 text-sm text-red-400">{error}</p>}

      {data && (
        <div className="space-y-6">
          {/* Sunrise / Sunset & Important Timings */}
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

          {/* Day & Night Choghadiya */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Day Choghadiya */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-5">
              <h3 className="mb-3 flex items-center gap-2 font-semibold text-white">
                <Sun className="h-5 w-5 text-amber-400" /> दिन का चौघड़िया (Day Choghadiya)
              </h3>
              <div className="space-y-2">
                {data.dayChoghadiya?.map((slot: any, idx: number) => (
                  <div
                    key={idx}
                    className={`flex items-center justify-between rounded-lg p-2.5 text-xs ${
                      slot.isAuspicious
                        ? 'border border-emerald-500/30 bg-emerald-950/20 text-emerald-200'
                        : 'border border-slate-800 bg-slate-950/40 text-slate-300'
                    }`}
                  >
                    <span className="font-medium">{slot.name} ({slot.ruler})</span>
                    <span className="font-mono text-slate-400">
                      {formatTime(slot.startTime)} - {formatTime(slot.endTime)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Night Choghadiya */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-5">
              <h3 className="mb-3 flex items-center gap-2 font-semibold text-white">
                <Moon className="h-5 w-5 text-indigo-400" /> रात्रि का चौघड़िया (Night Choghadiya)
              </h3>
              <div className="space-y-2">
                {data.nightChoghadiya?.map((slot: any, idx: number) => (
                  <div
                    key={idx}
                    className={`flex items-center justify-between rounded-lg p-2.5 text-xs ${
                      slot.isAuspicious
                        ? 'border border-emerald-500/30 bg-emerald-950/20 text-emerald-200'
                        : 'border border-slate-800 bg-slate-950/40 text-slate-300'
                    }`}
                  >
                    <span className="font-medium">{slot.name} ({slot.ruler})</span>
                    <span className="font-mono text-slate-400">
                      {formatTime(slot.startTime)} - {formatTime(slot.endTime)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </ToolShell>
  );
}
