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
  onExportPdf?: (input: BirthInput) => void;
  loading?: boolean;
  pdfLoading?: boolean;
  buttonLabel?: string;
  showPdfButton?: boolean;
  initialValues?: Partial<BirthInput>;
}

export default function BirthDetailsForm({
  onSubmit,
  onExportPdf,
  loading,
  pdfLoading,
  buttonLabel = 'गणना करें',
  showPdfButton = false,
  initialValues,
}: BirthDetailsFormProps) {
  const [year, setYear] = useState(initialValues?.year ?? 1990);
  const [month, setMonth] = useState(initialValues?.month ?? 1);
  const [day, setDay] = useState(initialValues?.day ?? 1);
  const [hour, setHour] = useState(initialValues?.hour ?? 10);
  const [minute, setMinute] = useState(initialValues?.minute ?? 30);
  const [timezoneOffset, setTimezoneOffset] = useState(initialValues?.timezoneOffset ?? 5.5);
  const [latitude, setLatitude] = useState(initialValues?.latitude ?? 28.6139);
  const [longitude, setLongitude] = useState(initialValues?.longitude ?? 77.209);
  const [selectedCity, setSelectedCity] = useState('New Delhi');
  const [ayanamsa, setAyanamsa] = useState<string>('LAHIRI');
  const [observerType, setObserverType] = useState<'geocentric' | 'topocentric'>('geocentric');
  const [showAdvancedSettings, setShowAdvancedSettings] = useState(false);

  const handleCitySelect = (city: CityLocation) => {
    setLatitude(city.lat);
    setLongitude(city.lon);
    setTimezoneOffset(city.tz);
    setSelectedCity(city.name);
  };

  const getFormInput = (): BirthInput => ({
    year,
    month,
    day,
    hour,
    minute,
    timezoneOffset,
    latitude,
    longitude,
    ayanamsa,
    observerType,
    calculationMode: observerType,
  });

  const inputCls =
    'w-full rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-2 text-sm text-slate-100 outline-none focus:border-amber-500';

  return (
    <form
      action="#"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(getFormInput());
      }}
      className="space-y-4"
    >
      {/* City search quick selector */}
      <div>
        <span className="mb-1 block text-xs text-slate-400">
          जन्म स्थान (नगर चुनें या नीचे अक्षांश/देशांतर सीधे भरें):
        </span>
        <CitySearchInput onSelect={handleCitySelect} selectedCityName={selectedCity} />
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <label className="block">
          <span className="mb-1 block text-xs text-slate-400">जन्म वर्ष</span>
          <input
            type="number"
            className={inputCls}
            aria-label="जन्म वर्ष"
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
            aria-label="माह (1-12)"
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
            aria-label="दिनांक"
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
            aria-label="समय क्षेत्र (IST=5.5)"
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
            aria-label="घंटा (24h)"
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
            aria-label="मिनट"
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
            aria-label="अक्षांश (Latitude)"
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
            aria-label="देशांतर (Longitude)"
            value={longitude}
            onChange={(e) => setLongitude(Number(e.target.value))}
            required
          />
        </label>
      </div>

      {/* Advanced Calculation Settings: Ayanamsha & Geocentric/Topocentric Frame */}
      <div className="rounded-lg border border-slate-800 bg-slate-900/40 p-3">
        <button
          type="button"
          aria-expanded={showAdvancedSettings}
          onClick={() => setShowAdvancedSettings(!showAdvancedSettings)}
          className="flex w-full items-center justify-between text-xs font-medium text-amber-400 hover:text-amber-300"
        >
          <span>⚙️ गणना सेटिंग्स (अयनांश एवं जियोसेंट्रिक/टोपोसेंट्रिक चयन)</span>
          <span>{showAdvancedSettings ? '▲ छुपाएं' : '▼ बदलें'}</span>
        </button>

        {showAdvancedSettings && (
          <div className="mt-3 grid grid-cols-1 gap-3 pt-2 border-t border-slate-800 md:grid-cols-2">
            <div>
              <label className="block">
                <span className="mb-1 block text-xs text-slate-300 font-medium">अयनांश प्रणाली (Ayanamsha System):</span>
              <select
                aria-label="अयनांश प्रणाली"
                value={ayanamsa}
                onChange={(e) => setAyanamsa(e.target.value)}
                className={inputCls}
              >
                <option value="LAHIRI">लाहिरी / चित्रापक्ष (Lahiri - राष्ट्रीय मानक)</option>
                <option value="RAMAN">बी. वी. रमण (B.V. Raman Ayanamsha)</option>
                <option value="KP">के. पी. पद्धति (Krishnamurti Padhdhati)</option>
                <option value="YUKTESHWAR">श्री युक्तेश्वर (Sri Yukteshwar)</option>
                <option value="TRUE_CHITRA">वास्तविक चित्रा (True Chitra Star 180°)</option>
                <option value="SURYA_SIDDHANTA">सूर्य सिद्धांत (Surya Siddhanta)</option>
                <option value="SAYANA">सायान / वेस्टर्न (Tropical / Zero Ayanamsa)</option>
              </select>
              </label>
            </div>

            <div>
              <label className="block">
                <span className="mb-1 block text-xs text-slate-300 font-medium">गणना आधार / दृष्टि बिंदु (Observer Frame):</span>
              <select
                aria-label="गणना आधार / दृष्टि बिंदु"
                value={observerType}
                onChange={(e) => setObserverType(e.target.value as 'geocentric' | 'topocentric')}
                className={inputCls}
              >
                <option value="geocentric">जियोसेंट्रिक (Geocentric - पृथ्वी केंद्र / वैदिक मानक)</option>
                <option value="topocentric">टोपोसेंट्रिक (Topocentric - जन्म स्थान की सतह / लंबन सहित)</option>
              </select>
              </label>
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <button
          type="submit"
          disabled={loading}
          className="flex-1 rounded-lg bg-amber-500 py-2.5 text-sm font-semibold text-accent-contrast transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? 'गणना हो रही है…' : buttonLabel}
        </button>

        {showPdfButton && onExportPdf && (
          <button
            type="button"
            disabled={pdfLoading || loading}
            onClick={() => onExportPdf(getFormInput())}
            className="flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {pdfLoading ? 'PDF तैयार हो रहा है...' : '📄 PDF डाउनलोड करें'}
          </button>
        )}
      </div>
    </form>
  );
}
