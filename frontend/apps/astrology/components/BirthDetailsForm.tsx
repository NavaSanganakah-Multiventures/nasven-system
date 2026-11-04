'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Frontend — Reusable Birth Details Form with City Search
 * Rule 06 / Rule 12 compliant: Sub-250 lines.
 */

import { useState } from 'react';
import type { BirthInput } from '@/lib/types';
import CitySearchInput, { CityLocation } from './CitySearchInput';

export interface BirthDetailsFormProps {
  onSubmit: (input: BirthInput) => void;
  loading?: boolean;
  buttonLabel?: string;
}

export default function BirthDetailsForm({
  onSubmit,
  loading,
  buttonLabel = 'गणना करें',
}: BirthDetailsFormProps) {
  const [year, setYear] = useState(1990);
  const [month, setMonth] = useState(1);
  const [day, setDay] = useState(1);
  const [hour, setHour] = useState(10);
  const [minute, setMinute] = useState(30);
  const [timezoneOffset, setTimezoneOffset] = useState(5.5);
  const [latitude, setLatitude] = useState(28.6139);
  const [longitude, setLongitude] = useState(77.209);
  const [selectedCity, setSelectedCity] = useState('New Delhi');

  const handleCitySelect = (city: CityLocation) => {
    setLatitude(city.lat);
    setLongitude(city.lon);
    setTimezoneOffset(city.tz);
    setSelectedCity(city.name);
  };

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
      className="space-y-4"
    >
      {/* City search quick selector */}
      <div>
        <label className="mb-1 block text-xs text-slate-400">
          जन्म स्थान (नगर चुनें या नीचे अक्षांश/देशांतर सीधे भरें):
        </label>
        <CitySearchInput onSelect={handleCitySelect} selectedCityName={selectedCity} />
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <label className="block">
          <span className="mb-1 block text-xs text-slate-400">जन्म वर्ष</span>
          <input
            type="number"
            className={inputCls}
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            required
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-slate-400">माह (1-12)</span>
          <input
            type="number"
            min={1}
            max={12}
            className={inputCls}
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            required
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-slate-400">दिनांक</span>
          <input
            type="number"
            min={1}
            max={31}
            className={inputCls}
            value={day}
            onChange={(e) => setDay(Number(e.target.value))}
            required
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-slate-400">समय क्षेत्र (IST=5.5)</span>
          <input
            type="number"
            step={0.5}
            className={inputCls}
            value={timezoneOffset}
            onChange={(e) => setTimezoneOffset(Number(e.target.value))}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-slate-400">घंटा (24h)</span>
          <input
            type="number"
            min={0}
            max={23}
            className={inputCls}
            value={hour}
            onChange={(e) => setHour(Number(e.target.value))}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-slate-400">मिनट</span>
          <input
            type="number"
            min={0}
            max={59}
            className={inputCls}
            value={minute}
            onChange={(e) => setMinute(Number(e.target.value))}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-slate-400">अक्षांश (Latitude)</span>
          <input
            type="number"
            step="any"
            className={inputCls}
            value={latitude}
            onChange={(e) => setLatitude(Number(e.target.value))}
            required
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-slate-400">देशांतर (Longitude)</span>
          <input
            type="number"
            step="any"
            className={inputCls}
            value={longitude}
            onChange={(e) => setLongitude(Number(e.target.value))}
            required
          />
        </label>
      </div>

      <button
        type="submit"
        disabled={loading}
        className="w-full rounded-lg bg-amber-500 py-2.5 text-sm font-semibold text-black transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {loading ? 'गणना हो रही है…' : buttonLabel}
      </button>
    </form>
  );
}
