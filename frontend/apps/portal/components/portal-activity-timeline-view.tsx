'use client';

import React, { useState, useEffect } from 'react';
import {
  Activity,
  CheckCircle2,
  Clock,
  Sparkles,
  ShieldCheck,
  TrendingUp,
  FolderGit2,
  ListTodo,
  FileText,
} from 'lucide-react';
import {
  PortalRequestsApi,
  ActivityItem,
  ActivitySummary,
} from '../lib/portal-requests-api';

export function PortalActivityTimelineView({ token }: { token: string }) {
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [summary, setSummary] = useState<ActivitySummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    (async () => {
      setLoading(true);
      try {
        const [items, sum] = await Promise.all([
          PortalRequestsApi.getActivity(token),
          PortalRequestsApi.getActivitySummary(token),
        ]);
        if (mounted) {
          setActivities(items);
          setSummary(sum);
        }
      } catch (err) {
        console.error('[PortalActivityTimeline] Failed to load activity feed:', err);
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    })();

    return () => {
      mounted = false;
    };
  }, [token]);

  return (
    <div className="space-y-6">
      {/* Executive Summary Cards */}
      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-1">
            <span className="text-[10px] text-slate-400 uppercase tracking-wider flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
              <span>कार्य प्रगति</span>
            </span>
            <p className="text-xl font-bold font-mono text-emerald-400">
              {summary.overallProgressPercent}%
            </p>
            <p className="text-[10px] text-slate-500">
              {summary.tasksCompletedCount} / {summary.tasksCount} कार्य पूर्ण
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-1">
            <span className="text-[10px] text-slate-400 uppercase tracking-wider flex items-center gap-1">
              <FolderGit2 className="w-3.5 h-3.5 text-amber-400" />
              <span>सक्रिय प्रोजेक्ट्स</span>
            </span>
            <p className="text-xl font-bold font-mono text-slate-100">{summary.projectsCount}</p>
            <p className="text-[10px] text-slate-500">तैनात एवं संचालित</p>
          </div>

          <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-1">
            <span className="text-[10px] text-slate-400 uppercase tracking-wider flex items-center gap-1">
              <FileText className="w-3.5 h-3.5 text-cyan-400" />
              <span>खुले अनुरोध</span>
            </span>
            <p className="text-xl font-bold font-mono text-slate-100">{summary.openRequestsCount}</p>
            <p className="text-[10px] text-slate-500">समीक्षाधीन / प्रक्रियाधीन</p>
          </div>

          <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-1">
            <span className="text-[10px] text-slate-400 uppercase tracking-wider flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-purple-400" />
              <span>कोटेशन प्रतीक्षारत</span>
            </span>
            <p className="text-xl font-bold font-mono text-purple-400">
              {summary.quotesAwaitingAcceptance}
            </p>
            <p className="text-[10px] text-slate-500">स्वीकृति हेतु उपलब्ध</p>
          </div>
        </div>
      )}

      {/* Timeline Section */}
      <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-4">
        <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
          <Activity className="w-4 h-4 text-emerald-400" />
          <span>गतिविधि टाइमलाइन (Live Activity Feed)</span>
        </h3>

        {loading ? (
          <div className="p-12 text-center text-xs text-slate-500">गतिविधियां लोड हो रही हैं...</div>
        ) : activities.length === 0 ? (
          <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-8 text-center text-xs text-slate-500">
            अभी कोई गतिविधि रिकॉर्ड नहीं हुई है।
          </div>
        ) : (
          <div className="relative pl-6 space-y-4 border-l border-slate-800 ml-2">
            {activities.map((item) => (
              <div key={item.id} className="relative group">
                <span className="absolute -left-[31px] top-1.5 w-3 h-3 rounded-full bg-slate-950 border-2 border-emerald-500 group-hover:scale-110 transition" />
                <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <p className="text-xs text-slate-200 font-medium">{item.sentence}</p>
                    <div className="flex items-center gap-2 text-[10px]">
                      <span
                        className={`px-1.5 py-0.2 rounded font-semibold ${
                          item.actorCategory === 'CLIENT'
                            ? 'bg-amber-500/10 text-amber-400'
                            : item.actorCategory === 'NASVEN'
                            ? 'bg-emerald-500/10 text-emerald-400'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {item.actorCategory}
                      </span>
                      {item.target && <span className="font-mono text-slate-500">{item.target}</span>}
                    </div>
                  </div>
                  <span className="text-[10px] text-slate-500 font-mono">
                    {new Date(item.timestamp).toLocaleString('hi-IN')}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
