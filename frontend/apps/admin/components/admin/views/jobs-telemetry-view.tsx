'use client';

import { useState, useEffect } from 'react';
import {
  RefreshCw,
  AlertCircle,
  Zap,
} from 'lucide-react';
import { systemTelemetryApi, SystemJob } from '@/lib/system-telemetry-api';

interface JobsTelemetryViewProps {
  token: string | null;
}

export function JobsTelemetryView({ token }: JobsTelemetryViewProps) {
  const [loading, setLoading] = useState(true);
  const [jobs, setJobs] = useState<SystemJob[]>([]);
  const [filter, setFilter] = useState<string>('ALL');
  const [error, setError] = useState<string | null>(null);

  const fetchJobs = async (isCancelled?: () => boolean) => {
    if (!token) return;
    try {
      setLoading(true);
      setError(null);
      const res = await systemTelemetryApi.listJobs(token);
      if (isCancelled?.()) return;
      if (res.success && res.data) {
        setJobs(res.data);
      } else {
        setError(res.error?.message || 'जॉब्स लोड करने में विफल');
      }
    } catch (err: any) {
      if (isCancelled?.()) return;
      setError(err.message || 'नेटवर्क त्रुटि');
    } finally {
      if (!isCancelled?.()) setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) void fetchJobs(() => cancelled);
    });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const filteredJobs = jobs.filter((j) => {
    if (filter === 'ALL') return true;
    return j.status === filter;
  });

  const pendingCount = jobs.filter((j) => j.status === 'PENDING').length;
  const runningCount = jobs.filter((j) => j.status === 'RUNNING').length;
  const completedCount = jobs.filter((j) => j.status === 'COMPLETED').length;
  const failedCount = jobs.filter((j) => j.status === 'FAILED').length;

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'COMPLETED':
        return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30';
      case 'RUNNING':
        return 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30 animate-pulse';
      case 'PENDING':
        return 'bg-amber-500/10 text-amber-400 border-amber-500/30';
      case 'FAILED':
        return 'bg-red-500/10 text-red-400 border-red-500/30';
      default:
        return 'bg-line text-muted border-line-strong';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 text-xs font-mono mb-2">
            <Zap className="w-3.5 h-3.5" />
            <span>Python 3.11+ FastAPI Standalone Worker • Port 8000</span>
          </div>
          <h2 className="text-lg font-bold text-foreground font-serif">
            हेवी-वर्कर एवं बैकग्राउंड जॉब्स टेलीमेट्री (Heavy-Worker Queue)
          </h2>
          <p className="text-xs text-muted">
            Node.js इवेंट लूप को ब्लॉक किए बिना PDF इनवॉइस, अंकसूची, व वैदिक गणनाओं का गैर-अवरोधक निष्पादन।
          </p>
        </div>

        <button
          onClick={() => void fetchJobs()}
          disabled={loading}
          className="px-4 py-2 rounded-xl bg-surface border border-line text-text-soft hover:text-foreground hover:bg-line text-xs font-medium flex items-center gap-2 transition cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-amber-400' : ''}`} />
          कतार रिफ्रेश करें
        </button>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-surface border border-line/80 shadow-lg">
          <p className="text-[11px] font-mono text-muted uppercase">कुल संसाधित कार्य</p>
          <p className="text-xl font-bold text-foreground mt-2 font-mono tabular-nums">{jobs.length}</p>
          <p className="text-[10px] text-muted mt-1">सिस्टम जॉब्स लॉग</p>
        </div>
        <div className="p-5 rounded-2xl bg-surface border border-line/80 shadow-lg">
          <p className="text-[11px] font-mono text-muted uppercase">सफलतापूर्वक पूर्ण</p>
          <p className="text-xl font-bold text-emerald-400 mt-2 font-mono tabular-nums">{completedCount}</p>
          <p className="text-[10px] text-muted mt-1">HTTP 202 Accepted पाइपलाइन</p>
        </div>
        <div className="p-5 rounded-2xl bg-surface border border-line/80 shadow-lg">
          <p className="text-[11px] font-mono text-muted uppercase">कतार में प्रतीक्षारत</p>
          <p className="text-xl font-bold text-amber-400 mt-2 font-mono tabular-nums">{pendingCount}</p>
          <p className="text-[10px] text-muted mt-1">Python वर्कर को असाइन्ड</p>
        </div>
        <div className="p-5 rounded-2xl bg-surface border border-line/80 shadow-lg">
          <p className="text-[11px] font-mono text-muted uppercase">विफल अथवा निरस्त</p>
          <p className="text-xl font-bold text-red-400 mt-2 font-mono tabular-nums">{failedCount}</p>
          <p className="text-[10px] text-muted mt-1">स्वतः पुनःप्रयास (Auto-Retry)</p>
        </div>
      </div>

      {/* Filter Tabs & Jobs Table */}
      <div className="rounded-2xl bg-surface border border-line/80 overflow-hidden shadow-xl">
        <div className="p-4 border-b border-line/80 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            {['ALL', 'PENDING', 'RUNNING', 'COMPLETED', 'FAILED'].map((st) => (
              <button
                key={st}
                onClick={() => setFilter(st)}
                className={`px-3 py-1 rounded-lg text-xs font-mono transition cursor-pointer ${
                  filter === st
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    : 'text-muted hover:text-foreground hover:bg-surface border border-transparent'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
          <span className="text-[11px] font-mono text-muted">
            दिखाए गए: {filteredJobs.length} कार्य
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-text-soft">
            <thead className="bg-background/80 border-b border-line text-[11px] font-mono text-muted">
              <tr>
                <th className="py-3 px-4 font-semibold">जॉब आईडी (Job ID)</th>
                <th className="py-3 px-4 font-semibold">प्रकार (Task Type)</th>
                <th className="py-3 px-4 font-semibold">स्थिति (Status)</th>
                <th className="py-3 px-4 font-semibold">संस्था आईडी (Org ID)</th>
                <th className="py-3 px-4 font-semibold">समय (Created At)</th>
                <th className="py-3 px-4 font-semibold text-right">विवरण / परिणाम</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60 font-sans">
              {filteredJobs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-muted font-mono text-xs">
                    वर्तमान में कोई कार्य नहीं है।
                  </td>
                </tr>
              ) : (
                filteredJobs.map((j) => (
                  <tr key={j.id} className="hover:bg-surface/40 transition">
                    <td className="py-3 px-4 font-mono text-[11px] text-text-soft">{j.id.slice(0, 8)}...</td>
                    <td className="py-3 px-4">
                      <span className="px-2.5 py-1 rounded-md bg-surface text-amber-300 border border-amber-500/20 font-mono text-[10px]">
                        {j.job_type}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono border ${getStatusBadge(j.status)}`}>
                        {j.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-muted">
                      {j.org_id ? `${j.org_id.slice(0, 8)}...` : 'प्लेटफॉर्म'}
                    </td>
                    <td className="py-3 px-4 text-muted text-[11px]">
                      {new Date(j.created_at).toLocaleString('hi-IN')}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {j.error_message ? (
                        <span className="text-red-400 font-mono text-[11px] truncate max-w-[150px] inline-block" title={j.error_message}>
                          {j.error_message}
                        </span>
                      ) : (
                        <span className="text-emerald-400 font-mono text-[11px]">
                          सफल निष्पादन ✓
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

