'use client';

import { useState, type FormEvent } from 'react';
import { saveMyAstrologerProfile, type Astrologer } from '@/lib/astrologers';

const STATUS_LABEL: Record<string, string> = {
  PENDING: 'सत्यापन लंबित',
  VERIFIED: 'सत्यापित',
  REJECTED: 'अस्वीकृत',
  SUSPENDED: 'निलंबित',
};

export default function ProfileEditor({
  profile,
  onSaved,
}: {
  profile: Astrologer | null;
  onSaved: (astrologer: Astrologer) => void;
}) {
  const [displayName, setDisplayName] = useState(profile?.display_name || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [experienceYears, setExperienceYears] = useState(profile?.experience_years ?? 0);
  const [languages, setLanguages] = useState((profile?.languages || ['hi']).join(', '));
  const [specialties, setSpecialties] = useState((profile?.specialties || []).join(', '));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const inputCls =
    'w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-amber-500';

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    const res = await saveMyAstrologerProfile({
      displayName: displayName.trim(),
      bio: bio.trim() || undefined,
      experienceYears: Number(experienceYears) || 0,
      languages: languages.split(',').map((s) => s.trim()).filter(Boolean),
      specialties: specialties.split(',').map((s) => s.trim()).filter(Boolean),
    });
    setSaving(false);
    if (res.success && res.data?.astrologer) {
      onSaved(res.data.astrologer);
      setNotice(
        res.data.astrologer.kyc_status === 'VERIFIED'
          ? 'प्रोफ़ाइल सहेजी गई।'
          : 'प्रोफ़ाइल सहेजी गई। सत्यापन (KYC) के बाद आप सार्वजनिक सूची में दिखेंगे।'
      );
    } else {
      setError(res.error?.message || 'प्रोफ़ाइल सहेजी नहीं जा सकी।');
    }
  };

  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/40 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-white">ज्योतिषी प्रोफ़ाइल</h2>
        {profile && (
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
              profile.kyc_status === 'VERIFIED'
                ? 'bg-emerald-500/15 text-emerald-300'
                : profile.kyc_status === 'REJECTED'
                  ? 'bg-red-500/15 text-red-300'
                  : 'bg-amber-500/15 text-amber-300'
            }`}
          >
            {STATUS_LABEL[profile.kyc_status] || profile.kyc_status}
          </span>
        )}
      </div>

      <label className="block">
        <span className="mb-1 block text-xs text-slate-300">प्रदर्शित नाम *</span>
        <input
          className={inputCls}
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          maxLength={150}
          required
        />
      </label>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-xs text-slate-300">अनुभव (वर्ष)</span>
          <input
            type="number"
            min={0}
            max={80}
            className={inputCls}
            value={experienceYears}
            onChange={(e) => setExperienceYears(Number(e.target.value))}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-slate-300">भाषाएँ (कॉमा से अलग)</span>
          <input
            className={inputCls}
            value={languages}
            onChange={(e) => setLanguages(e.target.value)}
            placeholder="hi, en"
          />
        </label>
      </div>

      <label className="block">
        <span className="mb-1 block text-xs text-slate-300">विशेषज्ञताएँ (कॉमा से अलग)</span>
        <input
          className={inputCls}
          value={specialties}
          onChange={(e) => setSpecialties(e.target.value)}
          placeholder="विवाह एवं मिलान, करियर एवं व्यवसाय"
        />
      </label>

      <label className="block">
        <span className="mb-1 block text-xs text-slate-300">परिचय</span>
        <textarea
          className={`${inputCls} min-h-28`}
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          maxLength={2000}
          placeholder="अपनी शिक्षा, परंपरा और परामर्श शैली के बारे में लिखें…"
        />
      </label>

      {error && <p className="text-xs text-red-400">{error}</p>}
      {notice && <p className="text-xs text-emerald-300">{notice}</p>}

      <button
        type="submit"
        disabled={saving}
        className="rounded-lg bg-amber-500 px-5 py-2 text-sm font-bold text-black hover:bg-amber-400 disabled:opacity-50"
      >
        {saving ? 'सहेजा जा रहा है…' : 'प्रोफ़ाइल सहेजें'}
      </button>
    </form>
  );
}
