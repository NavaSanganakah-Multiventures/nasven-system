'use client';

import { useState, useEffect, useRef } from 'react';
import ToolShell from '@/components/ToolShell';
import BirthDetailsForm from '@/components/BirthDetailsForm';
import { calcEphemeris, calcMandochch, type EphemerisBodyRow } from '@/lib/tools';
import { DEFAULT_DELHI_COORDS } from '@/lib/seo';
import type { MandochchMap } from '@/lib/server-daily';
import type { BirthInput } from '@/lib/types';

export default function EphemerisToolClient({
  initialEphemeris,
  initialMandochch,
  istDateLabel,
  istIsoDate,
  istYear,
  istMonth,
  istDay,
}: {
  initialEphemeris: Record<string, EphemerisBodyRow> | null;
  initialMandochch: MandochchMap | null;
  istDateLabel: string;
  istIsoDate: string;
  istYear: number;
  istMonth: number;
  istDay: number;
}) {
  const [ephemeris, setEphemeris] = useState<Record<string, EphemerisBodyRow> | null>(initialEphemeris);
  const [mandochch, setMandochch] = useState<MandochchMap | null>(initialMandochch);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const reqIdRef = useRef(0);

  useEffect(() => {
    if (initialEphemeris) return;
    let cancelled = false;
    Promise.all([
      calcEphemeris({ year: istYear, month: istMonth, day: istDay, hour: 6, minute: 0, ...DEFAULT_DELHI_COORDS }),
      calcMandochch({ dateString: istIsoDate }),
    ])
      .then(([ephRes, mandRes]) => {
        if (cancelled) return;
        if (ephRes.success && ephRes.data) setEphemeris(ephRes.data);
        else setError(ephRes.error?.message || 'ग्रह सारणी लोड नहीं हो सकी।');
        if (mandRes.success && mandRes.data) setMandochch(mandRes.data);
      })
      .catch(() => {
        if (!cancelled) setError('ग्रह सारणी लोड नहीं हो सकी।');
      });
    return () => {
      cancelled = true;
    };
  }, [initialEphemeris, istIsoDate, istYear, istMonth, istDay]);

  const run = async (birth: BirthInput) => {
    const reqId = ++reqIdRef.current;
    setLoading(true);
    setError('');
    const dateString = `${birth.year}-${String(birth.month).padStart(2, '0')}-${String(birth.day).padStart(2, '0')}`;
    try {
      const [ephRes, mandRes] = await Promise.all([calcEphemeris(birth), calcMandochch({ dateString })]);
      if (reqId !== reqIdRef.current) return;
      if (ephRes.success && ephRes.data) setEphemeris(ephRes.data);
      else setError(ephRes.error?.message || 'ग्रह सारणी गणना विफल रही।');
      if (mandRes.success && mandRes.data) setMandochch(mandRes.data);
    } catch {
      if (reqId === reqIdRef.current) setError('सर्वर से संपर्क नहीं हो सका।');
    } finally {
      if (reqId === reqIdRef.current) setLoading(false);
    }
  };

  return (
    <ToolShell
      title={`आज का खगोलीय एफेमेरिस एवं मंदोच्च — ${istDateLabel}`}
      subtitle="दृक्-गणित खगोलीय मॉडल आधारित RA, Declination, Ecliptic Longitude, पृथ्वी से दूरी (AU), दैनिक गति व वक्री/मार्गी अवस्था।"
    >
      <div className="mb-6 rounded-xl border border-slate-800 bg-slate-900/40 p-5">
        <BirthDetailsForm onSubmit={run} loading={loading} />
        {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
      </div>

      {ephemeris && (
        <div className="space-y-6">
          <section className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/40 p-4">
            <h2 className="mb-3 text-base font-semibold text-white">खगोलीय ग्रह सारणी (Astronomical Ephemeris)</h2>
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 pr-3">पिंड (Body)</th>
                  <th className="py-2 pr-3">स्थिति / गति</th>
                  <th className="py-2 pr-3">भोगांश (Ecl. Lon)</th>
                  <th className="py-2 pr-3">अक्षांश (Lat)</th>
                  <th className="py-2 pr-3">RA / Dec</th>
                  <th className="py-2 pr-3">दूरी (AU)</th>
                  <th className="py-2">दैनिक गति (°/दिन)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {Object.entries(ephemeris).map(([key, row]) => (
                  <tr key={key}>
                    <td className="py-2.5 pr-3 font-semibold text-amber-300">{row.name}</td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          row.isRetrograde ? 'bg-rose-500/20 text-rose-300' : 'bg-emerald-500/20 text-emerald-300'
                        }`}
                      >
                        {row.motionType}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-slate-200">{row.eclipticLongitude.toFixed(4)}°</td>
                    <td className="py-2.5 pr-3 font-mono text-slate-400">{row.eclipticLatitude.toFixed(4)}°</td>
                    <td className="py-2.5 pr-3 font-mono text-slate-400">
                      {row.rightAscension.toFixed(2)}h / {row.declination.toFixed(2)}°
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-slate-300">{row.distanceAU.toFixed(4)}</td>
                    <td className="py-2.5 font-mono text-slate-200">{row.dailySpeedDegrees.toFixed(4)}°</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          {mandochch && (
            <section>
              <h2 className="mb-3 text-base font-semibold text-white">मंदोच्च / मंदनीच कक्षीय अवस्था (Apsis 3D States)</h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {Object.entries(mandochch).map(([k, item]) => (
                  <div key={k} className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
                    <h3 className="text-sm font-semibold text-amber-300">{item.name}</h3>
                    <p className="mt-1 text-xs text-slate-300">{item.astronomicalState}</p>
                    <p className="mt-1.5 text-[11px] text-slate-400">{item.astrologicalEffect}</p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </ToolShell>
  );
}
