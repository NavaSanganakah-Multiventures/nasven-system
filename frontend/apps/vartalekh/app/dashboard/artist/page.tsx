"use client";
import { vartalekhFetch, buildLoginUrl } from '@/lib/api-client';
import { fetchMeResponse } from '@/lib/auth';
import { DashboardSkeleton } from '@/components/Skeleton';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import DashboardSidebar from '@/components/DashboardSidebar';
import { BadgeCheck, Send } from 'lucide-react';

export default function ArtistApplicationPage() {
  const [user, setUser] = useState<any>(null);
  const [bio, setBio] = useState('');
  const [portfolio, setPortfolio] = useState('');
  const [categories, setCategories] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const router = useRouter();

  useEffect(() => {
    (async () => {
      try {
        const res = await fetchMeResponse();
        if (!res.ok) return router.push(buildLoginUrl(window.location.pathname));
        setUser(await res.json());
      } finally {
        setLoading(false);
      }
    })();
  }, [router]);

  const apply = async () => {
    setSubmitting(true);
    setMessage('');
    try {
      const res = await vartalekhFetch('/artist/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bio,
          portfolio_links: portfolio.split(',').map((x) => x.trim()).filter(Boolean),
          categories: categories.split(',').map((x) => x.trim()).filter(Boolean)
        })
      });
      const data = await res.json();
      setMessage(data.message || data.error || 'Done');
    } catch {
      setMessage('Application failed. Please retry.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <DashboardSkeleton label="लोड हो रहा है…" />;

  // Already approved: applying again would reset artist_status to
  // pending on the backend, so show the status instead of the form.
  if (user?.artist_status === 'approved' || user?.role === 'Artist') {
    return (
      <div className="min-h-screen bg-background flex flex-col md:flex-row">
        <DashboardSidebar user={user} />
        <main className="flex-1 p-8 md:p-12">
          <div className="max-w-3xl mx-auto bg-surface border rounded-2xl p-8 shadow-sm">
            <h1 className="text-2xl font-bold flex items-center gap-2"><BadgeCheck className="text-green-600" /> आप पहले से Artist हैं</h1>
            <p className="text-sm text-muted mt-2">आपकी artist verification approved है — दोबारा आवेदन करने की ज़रूरत नहीं है।</p>
            <Link href="/dashboard/artist-dashboard" className="inline-flex mt-4 bg-purple-600 text-accent-contrast px-5 py-3 rounded-xl font-semibold">Artist Dashboard खोलें</Link>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col md:flex-row">
      <DashboardSidebar user={user} />
      <main className="flex-1 p-8 md:p-12">
        <div className="max-w-3xl mx-auto bg-surface border rounded-2xl p-8 shadow-sm">
          <h1 className="text-2xl font-bold flex items-center gap-2"><BadgeCheck className="text-purple-600" /> Become an Artist</h1>
          <p className="text-sm text-muted mt-2">Admin verification ke baad hi aap Artist banenge aur publish kar paayenge.</p>

          <div className="mt-6 space-y-4">
            <textarea value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Short bio" className="w-full border rounded-xl p-3 min-h-[110px]" />
            <input value={portfolio} onChange={(e) => setPortfolio(e.target.value)} placeholder="Portfolio links (comma separated)" className="w-full border rounded-xl p-3" />
            <input value={categories} onChange={(e) => setCategories(e.target.value)} placeholder="Preferred categories (comma separated)" className="w-full border rounded-xl p-3" />
            <button onClick={apply} disabled={submitting} className="inline-flex items-center gap-2 bg-purple-600 text-accent-contrast px-5 py-3 rounded-xl font-semibold disabled:opacity-50">
              <Send size={16} /> {submitting ? 'Submitting...' : 'Submit Application'}
            </button>
            {message && <p className="text-sm font-medium text-text-soft">{message}</p>}
          </div>
        </div>
      </main>
    </div>
  );
}
