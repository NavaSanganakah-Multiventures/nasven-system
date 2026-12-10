'use client';

import { useState, type FormEvent } from 'react';
import { saveMyAstrologerProfile, type AstrologerProfilePayload } from '@/lib/portal';
import type { Astrologer } from '@/lib/types';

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

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    const payload: AstrologerProfilePayload = {
      displayName: displayName.trim(),
      bio: bio.trim() || undefined,
      experienceYears: Number(experienceYears) || 0,
      languages: languages.split(',').map((s) => s.trim()).filter(Boolean),
      specialties: specialties.split(',').map((s) => s.trim()).filter(Boolean),
    };
    const res = await saveMyAstrologerProfile(payload);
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
    <form onSubmit={onSubmit} className="trust-card space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">ज्योतिषी प्रोफ़ाइल</h2>
        {profile && (
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
              profile.kyc_status === 'VERIFIED'
                ? 'bg-green-100 text-green-800'
                : profile.kyc_status === 'REJECTED'
                  ? 'bg-red-100 text-red-700'
                  : 'bg-amber-100 text-amber-800'
            }`}
          >
            {STATUS_LABEL[profile.kyc_status] || profile.kyc_status}
          </span>
        )}
      </div>

      <label className="block">
        <span className="mb-1 block text-xs text-[var(--text-muted)]">प्रदर्शित नाम *</span>
        <input
          className="input-field"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          maxLength={150}
          required
        />
      </label>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-xs text-[var(--text-muted)]">अनुभव (वर्ष)</span>
          <input
            type="number"
            min={0}
            max={80}
            className="input-field"
            value={experienceYears}
            onChange={(e) => setExperienceYears(Number(e.target.value))}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-[var(--text-muted)]">भाषाएँ (कॉमा से अलग)</span>
          <input
            className="input-field"
            value={languages}
            onChange={(e) => setLanguages(e.target.value)}
            placeholder="hi, en"
          />
        </label>
      </div>

      <label className="block">
        <span className="mb-1 block text-xs text-[var(--text-muted)]">विशेषज्ञताएँ (कॉमा से अलग)</span>
        <input
          className="input-field"
          value={specialties}
          onChange={(e) => setSpecialties(e.target.value)}
          placeholder="विवाह एवं मिलान, करियर एवं व्यवसाय"
        />
      </label>

      <label className="block">
        <span className="mb-1 block text-xs text-[var(--text-muted)]">परिचय</span>
        <textarea
          className="input-field min-h-28"
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          maxLength={2000}
          placeholder="अपनी शिक्षा, परंपरा और परामर्श शैली के बारे में लिखें…"
        />
      </label>

      {error && <p className="text-xs text-red-600">{error}</p>}
      {notice && <p className="text-xs text-[var(--success)]">{notice}</p>}

      <button type="submit" disabled={saving} className="btn-primary">
        {saving ? 'सहेजा जा रहा है…' : 'प्रोफ़ाइल सहेजें'}
      </button>
    </form>
  );
}
