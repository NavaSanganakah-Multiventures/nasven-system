'use client';

import React from 'react';
import { History, CheckCircle2, Clock, AlertCircle, FlaskConical } from 'lucide-react';

interface PortalRunsHistoryProps {
  runs: any[];
  loading: boolean;
}

export function PortalRunsHistory({ runs, loading }: PortalRunsHistoryProps) {
  return (
    <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 backdrop-blur-sm">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
            <History className="w-4 h-4 text-emerald-400" />
            <span>Recent Deployments & Execution Audit</span>
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            Immutable log of every automated build, edge deployment, and backup executed for your organization.
          </p>
          {runs.some((r) => r.status === 'SIMULATED') && (
            <p className="mt-2 text-[11px] text-amber-300/90 bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2">
              SIMULATED rows record that a trigger happened — nothing was actually deployed, migrated or
              backed up. They will disappear once the delivery pipeline is live.
            </p>
          )}
        </div>
      </div>

      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-12 bg-slate-950/60 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : runs.length === 0 ? (
        <div className="p-6 text-center text-xs text-slate-500 bg-slate-950/40 rounded-xl border border-slate-800/60">
          No deployment runs recorded yet.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 font-mono text-[11px]">
                <th className="pb-3 font-medium">Type</th>
                <th className="pb-3 font-medium">Status</th>
                <th className="pb-3 font-medium">Started</th>
                <th className="pb-3 font-medium">Duration</th>
                <th className="pb-3 font-medium text-right">Run ID</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {runs.slice(0, 8).map((run) => (
                <tr key={run.id} className="text-slate-300 hover:bg-slate-950/40 transition">
                  <td className="py-3 font-semibold text-slate-200">
                    <span className="px-2 py-0.5 rounded bg-slate-800 font-mono text-[10px]">
                      {run.kind}
                    </span>
                  </td>
                  <td className="py-3">
                    {run.status === 'SIMULATED' ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-mono text-amber-300">
                        <FlaskConical className="w-3 h-3" /> SIMULATED
                      </span>
                    ) : run.status === 'COMPLETED' ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-400">
                        <CheckCircle2 className="w-3 h-3" /> SUCCESS
                      </span>
                    ) : run.status === 'RUNNING' ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-mono text-amber-400 animate-pulse">
                        <Clock className="w-3 h-3" /> RUNNING
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-mono text-rose-400">
                        <AlertCircle className="w-3 h-3" /> {run.status}
                      </span>
                    )}
                  </td>
                  <td className="py-3 text-slate-400 font-mono text-[11px]">
                    {new Date(run.startedAt).toLocaleString()}
                  </td>
                  <td className="py-3 text-slate-400 font-mono text-[11px]">
                    {run.finishedAt
                      ? `${Math.max(1, Math.round((new Date(run.finishedAt).getTime() - new Date(run.startedAt).getTime()) / 1000))}s`
                      : 'In progress...'}
                  </td>
                  <td className="py-3 text-right font-mono text-[10px] text-slate-500">
                    {run.id.slice(0, 8)}...
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

