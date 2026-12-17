"use client";
import { vartalekhFetch, buildLoginUrl } from '@/lib/api-client';
import { fetchMeResponse } from '@/lib/auth';
import { DashboardSkeleton } from '@/components/Skeleton';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import DashboardSidebar from '@/components/DashboardSidebar';
import { AlertCircle, Terminal, Clock, ShieldAlert } from 'lucide-react';

export default function SystemLogs() {
  const [logs, setLogs] = useState<any[]>([]);
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  const fetchLogs = async () => {
    try {
      const res = await vartalekhFetch('/dashboard/logs', {
        headers: {}
      });
      if (res.ok) {
        setLogs(await res.json());
      }
    } catch (e) {
      // Silent catch in UI
    }
  };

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
        await fetchLogs();
      } catch (e) {
        // Silent catch in UI
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [router]);

  if (loading) return <DashboardSkeleton label="लॉग लोड हो रहे हैं…" />;

  return (
    <div className="min-h-screen bg-[#fafafa] text-foreground font-sans selection:bg-purple-300 flex flex-col md:flex-row">
      <DashboardSidebar user={user} />

      <main className="flex-1 p-8 md:p-12 overflow-y-auto">
        <div className="max-w-6xl mx-auto">
          <div className="flex justify-between items-end mb-12 border-b-2 border-foreground pb-4">
            <h2 className="text-4xl font-black uppercase tracking-tight font-space flex items-center gap-4">
              <AlertCircle size={40} className="text-red-600" />
              System Event Logs
            </h2>
            <div className="text-right">
              <p className="text-xs font-black uppercase tracking-widest text-muted">Alert System</p>
              <p className="text-sm font-bold text-red-600 uppercase tracking-widest flex items-center gap-2 justify-end">
                <ShieldAlert size={16} />
                Active Monitoring
              </p>
            </div>
          </div>

          <div className="bg-foreground text-green-400 font-mono p-6 border-4 border-foreground shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] rounded-none h-[600px] flex flex-col">
            <div className="flex items-center gap-2 mb-4 border-b border-green-900 pb-2">
              <Terminal size={16} />
              <span className="text-xs uppercase tracking-widest font-bold">Terminal Output / Error Stream</span>
            </div>
            
            <div className="flex-1 overflow-y-auto space-y-4 pr-4 custom-scrollbar">
              {logs.map((log) => (
                <div key={log.id} className="border-l-2 border-red-500 pl-4 py-2 bg-red-950/20">
                  <div className="flex items-center gap-4 mb-2 text-xs text-muted">
                    <span className="flex items-center gap-1"><Clock size={12} /> {new Date(log.timestamp || log.created_at).toLocaleString()}</span>
                    <span className="text-red-400 font-bold">{log.level || 'ERROR'}</span>
                    <span>ID: {String(log.id ?? '').split('-')[0]}</span>
                  </div>
                  <p className="text-sm text-red-300 font-bold mb-2">{log.message}</p>
                  {log.context && (
                    <div className="text-[10px] text-muted uppercase tracking-widest font-bold">
                      Context: {log.context}
                    </div>
                  )}
                </div>
              ))}
              {logs.length === 0 && (
                <div className="text-center py-12 text-green-700">
                  <p className="animate-pulse">&gt; System nominal. No recent errors detected.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
