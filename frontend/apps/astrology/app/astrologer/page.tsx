'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Sparkles, ShieldAlert, CalendarDays, ListChecks, Clock3, UserRound } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { fetchMyAstrologerProfile, type Astrologer } from '@/lib/astrologers';
import ProfileEditor from '@/components/astrologer/ProfileEditor';
import ServiceManager from '@/components/astrologer/ServiceManager';
import AvailabilityEditor from '@/components/astrologer/AvailabilityEditor';
import TimeOffEditor from '@/components/astrologer/TimeOffEditor';
import AppointmentInbox from '@/components/astrologer/AppointmentInbox';

type Tab = 'profile' | 'services' | 'availability' | 'appointments';

const TABS: Array<{ id: Tab; label: string; icon: typeof UserRound }> = [
  { id: 'profile', label: 'प्रोफ़ाइल', icon: UserRound },
  { id: 'services', label: 'सेवाएँ', icon: ListChecks },
  { id: 'availability', label: 'उपलब्धता', icon: Clock3 },
  { id: 'appointments', label: 'अपॉइंटमेंट', icon: CalendarDays },
];

export default function AstrologerPortalPage() {
  const { isLoggedIn, isAuthReady, isAuthChecking, isLoggingOut } = useAuth();
  const authSettled = isAuthReady && !isAuthChecking;
  const [tab, setTab] = useState<Tab>('profile');
  const [profile, setProfile] = useState<Astrologer | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!authSettled || !isLoggedIn) return;
    let active = true;
    fetchMyAstrologerProfile().then((res) => {
      if (!active) return;
      setLoading(false);
      if (res.success) {
        setProfile(res.data?.astrologer ?? null);
        setError('');
      } else {
        setError(res.error?.message || 'ज्योतिषी प्रोफ़ाइल लोड नहीं हो सकी।');
      }
    });
    return () => {
      active = false;
    };
  }, [authSettled, isLoggedIn]);

  if (isLoggingOut) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-14 text-center">
        <p className="text-sm text-slate-300">लॉगआउट हो रहा है…</p>
      </main>
    );
  }

  if (!authSettled) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-14 text-center">
        <p className="text-sm text-slate-400">लोड हो रहा है…</p>
      </main>
    );
  }

  if (!isLoggedIn) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-14 text-center">
        <Sparkles className="mx-auto mb-3 h-10 w-10 text-amber-400" />
        <h1 className="text-xl font-bold text-white">ज्योतिषी पोर्टल</h1>
        <p className="mt-2 text-sm text-slate-400">
          अपनी ज्योतिषी प्रोफ़ाइल, सेवाएँ, उपलब्धता और अपॉइंटमेंट प्रबंधित करने के लिए लॉगिन करें।
        </p>
        <Link
          href="/login?next=/astrologer"
          className="mt-5 inline-block rounded-lg bg-amber-500 px-5 py-2 text-sm font-semibold text-black"
        >
          लॉगिन करें
        </Link>
      </main>
    );
  }

  const needsProfile = !loading && !profile;

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">ज्योतिषी पोर्टल</h1>
          <p className="mt-1 text-xs text-slate-400">
            प्रोफ़ाइल, सेवाएँ, साप्ताहिक उपलब्धता और यजमानों के अपॉइंटमेंट एक ही स्थान पर।
          </p>
        </div>
        <Link
          href="/astrologers"
          className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:border-amber-500 hover:text-amber-300"
        >
          सार्वजनिक सूची देखें
        </Link>
      </div>

      {error && (
        <p className="rounded-lg border border-red-500/30 bg-red-950/20 p-3 text-xs text-red-300">{error}</p>
      )}

      {loading && <p className="text-sm text-slate-400">प्रोफ़ाइल जाँची जा रही है…</p>}

      {needsProfile && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200">
          <ShieldAlert className="mb-1 inline h-4 w-4" /> आपकी ज्योतिषी प्रोफ़ाइल अभी नहीं बनी है। नीचे
          फ़ॉर्म भरकर शुरुआत करें। सत्यापन (KYC) के बाद ही आप सार्वजनिक सूची में दिखेंगे।
        </div>
      )}

      <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-2">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            disabled={!profile && id !== 'profile'}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
              tab === id ? 'bg-amber-500 text-black' : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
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
