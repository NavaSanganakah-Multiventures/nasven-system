"use client";
import { vartalekhFetch, buildLoginUrl } from '@/lib/api-client';
import { fetchMeResponse } from '@/lib/auth';
import { DashboardSkeleton } from '@/components/Skeleton';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import DashboardSidebar from '@/components/DashboardSidebar';
import { useVartalekhStream } from '@/lib/useVartalekhStream';
import { CheckCircle2, XCircle } from 'lucide-react';

export default function ArtistApplicationsAdminPage() {
  const [user, setUser] = useState<any>(null);
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  const fetchList = async () => {
    const res = await vartalekhFetch('/dashboard/artist-applications', { headers: {} });
    if (res.ok) setItems(await res.json());
  };

  useEffect(() => {
    (async () => {
      const res = await fetchMeResponse();
      if (!res.ok) return router.push(buildLoginUrl(window.location.pathname));
      const me = await res.json();
      setUser(me);
      if (!me.isSuperAdmin) return router.push('/dashboard/write');
      await fetchList();
      setLoading(false);
    })();
  }, [router]);

  // Live: new artist applications appear instantly (SSE).
  useVartalekhStream((event) => {
    if (event.type === 'artist.applied') void fetchList();
  });

  const decide = async (id: string, action: 'approve' | 'reject') => {
    let reason: string | undefined;
    if (action === 'reject') {
      const entered = prompt('Reject reason:');
      if (entered === null) return; // cancelled — do not reject
      reason = entered.trim() || 'Rejected by admin';
    }
    try {
      const res = await vartalekhFetch(`/dashboard/artist-applications/${id}/${action}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(reason ? { reason } : {})
      });
      if (!res.ok) {
        const err: any = await res.json().catch(() => null);
        const errText = typeof err?.error === 'string' ? err.error : err?.error?.message;
        alert(errText || 'Failed to process application');
      }
    } catch {
      alert('Failed to process application. Please retry.');
    }
    await fetchList();
  };

  if (loading) return <DashboardSkeleton label="आवेदन लोड हो रहे हैं…" />;

  return (
    <div className="min-h-screen bg-background flex flex-col md:flex-row">
      <DashboardSidebar user={user} />
      <main className="flex-1 p-8 md:p-12">
        <div className="max-w-6xl mx-auto bg-surface border rounded-2xl overflow-hidden">
          <div className="p-6 border-b"><h1 className="text-2xl font-bold">Artist Applications</h1></div>
          <table className="w-full text-sm">
            <thead className="bg-background text-text-soft"><tr><th className="p-3 text-left">User</th><th className="p-3 text-left">Status</th><th className="p-3 text-left">Bio</th><th className="p-3 text-right">Actions</th></tr></thead>
            <tbody>
              {items.map((a) => (
                <tr key={a.id} className="border-t">
                  <td className="p-3"><div className="font-semibold">{a.name}</div><div className="text-xs text-muted">@{a.username || 'no-handle'} · {a.email}</div></td>
                  <td className="p-3 capitalize">{a.status}</td>
                  <td className="p-3 text-text-soft max-w-xl truncate">{a.bio || '-'}</td>
                  <td className="p-3 text-right space-x-2">
                    {a.status === 'pending' ? (
                      <>
                        <button onClick={() => decide(a.id, 'approve')} className="px-3 py-2 rounded-lg bg-green-600 text-accent-contrast inline-flex items-center gap-1"><CheckCircle2 size={14} />Approve</button>
                        <button onClick={() => decide(a.id, 'reject')} className="px-3 py-2 rounded-lg bg-red-600 text-accent-contrast inline-flex items-center gap-1"><XCircle size={14} />Reject</button>
                      </>
                    ) : (
                      <span className="text-xs font-bold text-muted uppercase tracking-wider">निर्णय लिया गया</span>
                    )}
                  </td>
                </tr>
              ))}
              {items.length === 0 && <tr><td className="p-6 text-center text-muted" colSpan={4}>No applications</td></tr>}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
