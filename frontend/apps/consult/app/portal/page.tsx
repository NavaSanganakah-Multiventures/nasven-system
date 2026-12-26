'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Sparkles, ShieldAlert, CalendarDays, ListChecks, Clock3, UserRound } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { fetchMyAstrologerProfile } from '@/lib/portal';
import type { Astrologer } from '@/lib/types';
import ProfileEditor from '@/components/portal/ProfileEditor';
import ServiceManager from '@/components/portal/ServiceManager';
import AvailabilityEditor from '@/components/portal/AvailabilityEditor';
import TimeOffEditor from '@/components/portal/TimeOffEditor';
import AppointmentInbox from '@/components/portal/AppointmentInbox';

type Tab = 'profile' | 'services' | 'availability' | 'appointments';

const TABS: Array<{ id: Tab; label: string; icon: typeof UserRound }> = [
  { id: 'profile', label: 'प्रोफ़ाइल', icon: UserRound },
  { id: 'services', label: 'सेवाएँ', icon: ListChecks },
  { id: 'availability', label: 'उपलब्धता', icon: Clock3 },
  { id: 'appointments', label: 'अपॉइंटमेंट', icon: CalendarDays },
];

export default function AstrologerPortalPage() {
  const { isLoggedIn, isAuthReady, isAuthChecking } = useAuth();
  const [tab, setTab] = useState<Tab>('profile');
  const [profile, setProfile] = useState<Astrologer | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isAuthReady || !isLoggedIn) return;
    let active = true;
    const timer = window.setTimeout(() => {
      setLoading(true);
      void fetchMyAstrologerProfile().then((res) => {
      if (!active) return;
      setLoading(false);
      if (res.success) {
        setProfile(res.data?.astrologer ?? null);
        setError('');
      } else {
        setError(res.error?.message || 'ज्योतिषी प्रोफ़ाइल लोड नहीं हो सकी।');
      }
      });
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [isAuthReady, isLoggedIn]);

  if (!isAuthReady || isAuthChecking) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-14 text-center">
        <p className="text-sm text-[var(--text-muted)]">प्रोफ़ाइल जाँची जा रही है…</p>
      </main>
    );
  }

  if (!isLoggedIn) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-14 text-center">
        <Sparkles className="mx-auto mb-3 h-10 w-10 text-[var(--accent)]" />
        <h1 className="text-xl font-bold">ज्योतिषी पोर्टल</h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">
          अपनी ज्योतिषी प्रोफ़ाइल, सेवाएँ, उपलब्धता और अपॉइंटमेंट प्रबंधित करने के लिए लॉगिन करें।
          NASVEN का एक ही खाता सब जगह काम करता है।
        </p>
        <Link href="/login?next=/portal" className="btn-primary mt-5 inline-block">
          लॉगिन करें
        </Link>
      </main>
    );
  }

  const needsProfile = !loading && !profile;

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">ज्योतिषी पोर्टल</h1>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            प्रोफ़ाइल, सेवाएँ, साप्ताहिक उपलब्धता और यजमानों के अपॉइंटमेंट एक ही स्थान पर।
          </p>
        </div>
        <Link href="/" className="btn-outline text-xs">
          सार्वजनिक सूची देखें
        </Link>
      </div>

      {error && (
        <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</p>
      )}

      {needsProfile && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
          <ShieldAlert className="mb-1 inline h-4 w-4" /> आपकी ज्योतिषी प्रोफ़ाइल अभी नहीं बनी है। नीचे
          फ़ॉर्म भरकर शुरुआत करें। सत्यापन (KYC) के बाद ही आप सार्वजनिक सूची में दिखेंगे।
        </div>
      )}

      <div className="flex flex-wrap gap-2 border-b border-[var(--border)] pb-3">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            disabled={!profile && id !== 'profile'}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              tab === id
                ? 'bg-[var(--accent)] text-accent-contrast'
                : 'bg-surface text-[var(--text-muted)] hover:bg-[var(--accent-light)]'
            } disabled:cursor-not-allowed disabled:opacity-40`}
          >
            <Icon className="h-3.5 w-3.5" /> {label}
          </button>
        ))}
      </div>

      {tab === 'profile' && (
        <ProfileEditor
          key={profile?.id || 'new'}
          profile={profile}
          onSaved={(astrologer) => setProfile(astrologer)}
        />
      )}
      {tab === 'services' && profile && <ServiceManager />}
      {tab === 'availability' && profile && (
        <div className="space-y-5">
          <AvailabilityEditor />
          <TimeOffEditor />
        </div>
      )}
      {tab === 'appointments' && profile && <AppointmentInbox />}
    </main>
  );
}
