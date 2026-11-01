'use client';

// Astrology NASA — Reusable birth details form (date, time, place, timezone)

import { useState } from 'react';
import type { BirthInput } from '@/lib/types';

export interface BirthDetailsFormProps {
  onSubmit: (input: BirthInput) => void;
  loading?: boolean;
  buttonLabel?: string;
}

export default function BirthDetailsForm({ onSubmit, loading, buttonLabel = 'गणना करें' }: BirthDetailsFormProps) {
  const [year, setYear] = useState(1990);
  const [month, setMonth] = useState(1);
  const [day, setDay] = useState(1);
  const [hour, setHour] = useState(10);
  const [minute, setMinute] = useState(30);
  const [timezoneOffset, setTimezoneOffset] = useState(5.5);
  const [latitude, setLatitude] = useState(28.6139);
  const [longitude, setLongitude] = useState(77.209);

  const inputCls =
    'w-full rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-2 text-sm text-slate-100 outline-none focus:border-amber-500';

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({
          year,
          month,
          day,
          hour,
          minute,
          timezoneOffset,
          latitude,
          longitude,
        });
      }}
      className="grid grid-cols-2 gap-3 md:grid-cols-4"
    >
      <label className="block">
        <span className="mb-1 block text-xs text-slate-400">वर्ष</span>
        <input type="number" className={inputCls} value={year} onChange={(e) => setYear(Number(e.target.value))} required />
      </label>
      <label className="block">
        <span className="mb-1 block text-xs text-slate-400">माह (1-12)</span>
        <input type="number" min={1} max={12} className={inputCls} value={month} onChange={(e) => setMonth(Number(e.target.value))} required />
      </label>
      <label className="block">
        <span className="mb-1 block text-xs text-slate-400">दिन</span>
        <input type="number" min={1} max={31} className={inputCls} value={day} onChange={(e) => setDay(Number(e.target.value))} required />
      </label>
      <label className="block">
        <span className="mb-1 block text-xs text-slate-400">समय क्षेत्र (IST=5.5)</span>
        <input type="number" step={0.5} className={inputCls} value={timezoneOffset} onChange={(e) => setTimezoneOffset(Number(e.target.value))} />
      </label>
      <label className="block">
        <span className="mb-1 block text-xs text-slate-400">घंटा (24h)</span>
        <input type="number" min={0} max={23} className={inputCls} value={hour} onChange={(e) => setHour(Number(e.target.value))} />
      </label>
      <label className="block">
        <span className="mb-1 block text-xs text-slate-400">मिनट</span>
        <input type="number" min={0} max={59} className={inputCls} value={minute} onChange={(e) => setMinute(Number(e.target.value))} />
      </label>
      <label className="block">
        <span className="mb-1 block text-xs text-slate-400">अक्षांश (latitude)</span>
        <input type="number" step="any" className={inputCls} value={latitude} onChange={(e) => setLatitude(Number(e.target.value))} required />
      </label>
      <label className="block">
        <span className="mb-1 block text-xs text-slate-400">देशांतर (longitude)</span>
        <input type="number" step="any" className={inputCls} value={longitude} onChange={(e) => setLongitude(Number(e.target.value))} required />
      </label>

      <button
        type="submit"
        disabled={loading}
        className="col-span-2 mt-1 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-black transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-50 md:col-span-4"
      >
        {loading ? 'गणना हो रही है…' : buttonLabel}
      </button>
    </form>
  );
}