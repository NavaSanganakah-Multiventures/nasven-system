'use client';

import React, { useState } from 'react';
import { Terminal, CheckCircle2, AlertCircle, Clock, Eye, RefreshCw } from 'lucide-react';
import { PortalRun } from './portal-types';

interface RunsTableProps {
  runs: PortalRun[];
  loading: boolean;
  onRefresh: () => void;
}

export function PortalRunsTable({ runs, loading, onRefresh }: RunsTableProps) {
  const [selectedRun, setSelectedRun] = useState<PortalRun | null>(null);

  const getStatusBadge = (status: PortalRun['status']) => {
    switch (status) {
      case 'COMPLETED':
        return (
          <span className="flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <CheckCircle2 className="w-3 h-3" /> COMPLETED
          </span>
        );
      case 'FAILED':
        return (
          <span className="flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-400 border border-rose-500/20">
            <AlertCircle className="w-3 h-3" /> FAILED
          </span>
        );
      case 'RUNNING':
        return (
          <span className="flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 animate-pulse">
            <Clock className="w-3 h-3" /> RUNNING
          </span>
        );
      case 'QUEUED':
        return (
          <span className="flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full bg-sky-500/10 text-sky-300 border border-sky-500/20">
            <Clock className="w-3 h-3" /> QUEUED
          </span>
        );
      case 'SIMULATED':
        return (
          <span
            className="flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/30"
            title="A trigger was recorded; nothing was deployed. Execution plane not wired yet."
          >
            <Clock className="w-3 h-3" /> SIMULATED
          </span>
        );
      default:
        return (
          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-800 text-slate-400">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 backdrop-blur-sm">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
            <span>Execution Runs & Telemetry Pipeline</span>
            <span className="text-xs font-mono px-2 py-0.5 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20">
              {runs.length} Runs
            </span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Audit-backed execution history for DEPLOY, MIGRATE and BACKUP jobs
          </p>
        </div>
        <button
          onClick={onRefresh}
          className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition cursor-pointer"
          title="Refresh Runs"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {runs.length === 0 ? (
        <div className="py-8 text-center border border-dashed border-slate-800 rounded-xl">
          <p className="text-xs text-slate-400">No execution runs recorded yet</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800/80 text-[11px] font-mono text-slate-400">
                <th className="pb-2.5 font-medium">Kind</th>
                <th className="pb-2.5 font-medium">Status</th>
                <th className="pb-2.5 font-medium">Started At</th>
                <th className="pb-2.5 font-medium">Finished At</th>
                <th className="pb-2.5 font-medium text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/40 font-mono">
              {runs.map((run) => (
                <tr key={run.id} className="hover:bg-slate-800/30 transition">
                  <td className="py-2.5 text-slate-200 font-medium">{run.kind}</td>
                  <td className="py-2.5">{getStatusBadge(run.status)}</td>
                  <td className="py-2.5 text-slate-400 text-[11px]">
                    {run.startedAt ? new Date(run.startedAt).toLocaleTimeString() : '—'}
                  </td>
                  <td className="py-2.5 text-slate-400 text-[11px]">
                    {run.finishedAt ? new Date(run.finishedAt).toLocaleTimeString() : '—'}
                  </td>
                  <td className="py-2.5 text-right">
                    <button
                      onClick={() => setSelectedRun(run)}
                      className="p-1 text-slate-400 hover:text-amber-400 transition cursor-pointer"
                      title="View Run Log"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selectedRun && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h4 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                <Terminal className="w-4 h-4 text-amber-400" />
                <span>Run Execution Log ({selectedRun.kind})</span>
              </h4>
              {getStatusBadge(selectedRun.status)}
            </div>
            <div className="mt-4 bg-slate-950 border border-slate-800 rounded-xl p-3 font-mono text-[11px] text-slate-300 max-h-60 overflow-y-auto whitespace-pre-wrap">
              {selectedRun.error ? (
                <span className="text-rose-400 font-semibold">[ERROR] {selectedRun.error}</span>
              ) : selectedRun.logRef ? (
                selectedRun.logRef
              ) : (
                'No log output available.'
              )}
            </div>
            <div className="mt-4 flex justify-end">
              <button
                onClick={() => setSelectedRun(null)}
                className="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
