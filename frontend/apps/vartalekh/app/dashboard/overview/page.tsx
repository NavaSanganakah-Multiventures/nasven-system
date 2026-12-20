"use client";
import { vartalekhFetch, buildLoginUrl } from '@/lib/api-client';
import { fetchMeResponse } from '@/lib/auth';
import { DashboardSkeleton } from '@/components/Skeleton';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import DashboardSidebar from '@/components/DashboardSidebar';
import { useVartalekhStream } from '@/lib/useVartalekhStream';
import { BarChart3, FileText, Users, Tag, TrendingUp, CheckCircle, Clock, XCircle } from 'lucide-react';

export default function DashboardOverview() {
  const [stats, setStats] = useState<any>(null);
  const [systemStatus, setSystemStatus] = useState<any>(null);
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {

    const fetchData = async () => {
      try {
        const userRes = await fetchMeResponse();
        if (userRes.ok) {
          const userData = await userRes.json() as any;
          setUser(userData);
          if (!userData.isSuperAdmin) {
            router.push('/dashboard/write');
            return;
          }
        } else {
          router.push(buildLoginUrl(window.location.pathname));
          return;
        }

        const statsRes = await vartalekhFetch('/dashboard/stats', { headers: {} });
        if (statsRes.ok) {
          const s = await statsRes.json();
          setStats(s);
          setSystemStatus({ Users: s.totalUsers || 0, Posts: s.totalPosts || 0, Categories: s.totalCategories || 0 });
        }

      } catch (e) {
        // Silent catch in UI
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [router]);

  // Live stats refresh on any post/artist change (SSE). Re-runs the mount
  // fetch for the stats block only — cheap, and keeps numbers instant.
  const refreshStats = async () => {
    try {
      const statsRes = await vartalekhFetch('/dashboard/stats', { headers: {} });
      if (statsRes.ok) {
        const s = await statsRes.json();
        setStats(s);
        setSystemStatus({ Users: s.totalUsers || 0, Posts: s.totalPosts || 0, Categories: s.totalCategories || 0 });
      }
    } catch {
      /* transient — next event or reload will fix it */
    }
  };
  useVartalekhStream(() => { void refreshStats(); });

  if (loading) return <DashboardSkeleton label="डैशबोर्ड लोड हो रहा है…" />;

  const totalPosts = stats?.posts?.reduce((acc: number, curr: any) => acc + curr.count, 0) || 0;
  const publishedPosts = stats?.posts?.find((p: any) => p.status === 'Published')?.count || 0;
  const pendingPosts = stats?.posts?.find((p: any) => p.status === 'Pending Review')?.count || 0;
  const rejectedPosts = stats?.posts?.find((p: any) => p.status === 'Rejected')?.count || 0;

  return (
    <div className="min-h-screen bg-background text-foreground font-sans selection:bg-purple-200 flex flex-col md:flex-row">
      <DashboardSidebar user={user} />

      <main className="flex-1 p-8 md:p-12 overflow-y-auto">
        <div className="max-w-6xl mx-auto">
          <div className="flex justify-between items-end mb-8 border-b border-line pb-4">
            <h2 className="text-3xl font-bold tracking-tight font-space flex items-center gap-3">
              <BarChart3 size={32} className="text-purple-600" />
              Terminal Overview
            </h2>
            <div className="text-right">
              <p className="text-xs font-medium text-muted">Node Status</p>
              {stats ? (
                <p className="text-sm font-semibold text-green-600 flex items-center gap-2 justify-end">
                  <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
                  PostgreSQL Connected
                </p>
              ) : (
                <p className="text-sm font-semibold text-muted flex items-center gap-2 justify-end">
                  <span className="w-2 h-2 bg-muted rounded-full"></span>
                  स्टेटस उपलब्ध नहीं
                </p>
              )}
            </div>
          </div>

          {/* System Alerts */}
          {systemStatus && (systemStatus.Posts === 0 || systemStatus.Categories === 0) && (
            <div className="mb-8 p-4 bg-orange-50 border border-orange-200 rounded-2xl flex items-center gap-4 text-orange-800">
              <div className="p-3 bg-surface rounded-xl shadow-sm">
                <XCircle size={24} className="text-orange-600" />
              </div>
              <div className="flex-1">
                <p className="font-bold">Initial Setup Required</p>
                <p className="text-sm font-medium opacity-80">Your database has no articles or categories. Please create some content to see results on the live site.</p>
              </div>
            </div>
          )}

          {/* Stats Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
            <StatCard title="Total Articles" value={totalPosts} icon={FileText} color="bg-blue-100 text-blue-600" />
            <StatCard title="Published" value={publishedPosts} icon={CheckCircle} color="bg-green-100 text-green-600" />
            <StatCard title="Pending Review" value={pendingPosts} icon={Clock} color="bg-yellow-100 text-yellow-600" />
            <StatCard title="System Users" value={systemStatus?.Users || 0} icon={Users} color="bg-purple-100 text-purple-600" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Post Distribution */}
            <div className="bg-surface rounded-2xl p-8 shadow-sm border border-surface-2">
              <h3 className="text-lg font-bold mb-6 border-b border-surface-2 pb-3">Article Distribution</h3>
              <div className="space-y-5">
                <ProgressBar label="Published" value={publishedPosts} total={totalPosts} color="bg-green-500" />
                <ProgressBar label="Pending" value={pendingPosts} total={totalPosts} color="bg-yellow-500" />
                <ProgressBar label="Rejected" value={rejectedPosts} total={totalPosts} color="bg-red-500" />
              </div>
            </div>

            {/* Quick Actions */}
            <div className="bg-surface rounded-2xl p-8 shadow-sm border border-surface-2">
              <h3 className="text-lg font-bold mb-6 border-b border-surface-2 pb-3">Quick Commands</h3>
              <div className="grid grid-cols-2 gap-4">
                <ActionLink href="/dashboard/write" label="New Article" icon={FileText} />
                <ActionLink href="/dashboard/categories" label="Add Category" icon={Tag} />
                <ActionLink href="/dashboard/users" label="Manage Access" icon={Users} />
                <ActionLink href="/" label="View Live Site" icon={TrendingUp} />
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

function StatCard({ title, value, icon: Icon, color }: any) {
  return (
    <div className="bg-surface rounded-3xl border border-background p-6 shadow-[0_8px_30px_rgb(0,0,0,0.04)] flex items-center gap-5 hover:shadow-[0_8px_30px_rgba(124,58,237,0.08)] transition-all duration-300 hover:-translate-y-1 group">
      <div className={`p-4 rounded-2xl ${color} transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3`}>
        <Icon size={28} />
      </div>
      <div>
        <p className="text-[11px] font-extrabold text-muted uppercase tracking-widest">{title}</p>
        <p className="text-4xl font-black font-space mt-1 tracking-tight text-foreground group-hover:text-purple-600 transition-colors">{value}</p>
      </div>
    </div>
  );
}

function ProgressBar({ label, value, total, color }: any) {
  const percentage = total > 0 ? (value / total) * 100 : 0;
  return (
    <div>
      <div className="flex justify-between text-sm font-semibold text-text-soft mb-2">
        <span>{label}</span>
        <span className="text-muted">{value} ({Math.round(percentage)}%)</span>
      </div>
      <div className="h-3 rounded-full bg-surface-2 overflow-hidden">
        <div className={`h-full ${color} transition-all duration-1000`} style={{ width: `${percentage}%` }}></div>
      </div>
    </div>
  );
}

function ActionLink({ href, label, icon: Icon }: any) {
  return (
    <a href={href} className="flex flex-col items-center justify-center p-6 border border-surface-2 rounded-xl hover:bg-background hover:border-purple-200 hover:text-purple-600 transition-all group shadow-sm hover:shadow-md">
      <Icon size={24} className="mb-3 text-muted group-hover:text-purple-600 group-hover:scale-110 transition-all" />
      <span className="text-sm font-semibold text-text-soft group-hover:text-purple-600 text-center">{label}</span>
    </a>
  );
}
