'use client';

import React from 'react';
import { AlertCircle, Plus, CheckCircle2, ShieldAlert } from 'lucide-react';
import { PortalApi } from '../../lib/portal-api';

interface Issue {
  id: string;
  title: string;
  description?: string;
  severity: 'CRITICAL' | 'MAJOR' | 'MINOR' | 'ENHANCEMENT';
  status: 'OPEN' | 'INVESTIGATING' | 'RESOLVED' | 'CLOSED';
  createdAt: string;
}

interface PortalIssuesViewProps {
  token: string;
  issues: Issue[];
  loading: boolean;
  onRefresh: () => void;
  onAddIssue: () => void;
}

export function PortalIssuesView({
  token,
  issues,
  loading,
  onRefresh,
  onAddIssue,
}: PortalIssuesViewProps) {
  const updateStatus = async (issueId: string, status: Issue['status']) => {
    try {
      await PortalApi.updateIssue(token, issueId, { status });
      onRefresh();
    } catch (err) {
      console.error('[ISSUES] Status update failed:', err);
    }
  };

  const getSeverityStyle = (s: Issue['severity']) => {
    switch (s) {
      case 'CRITICAL':
        return 'bg-rose-500/10 text-rose-400 border-rose-500/30';
      case 'MAJOR':
        return 'bg-amber-500/10 text-amber-400 border-amber-500/30';
      case 'MINOR':
        return 'bg-sky-500/10 text-sky-400 border-sky-500/30';
      default:
        return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30';
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-rose-400" />
            <span>Bug & Issue Tracker</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Log and resolve defects, edge cases, and UI regressions directly with engineering.
          </p>
        </div>
        <button
          onClick={onAddIssue}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-slate-950 font-medium text-xs shadow-lg shadow-rose-500/20 transition cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Report Defect</span>
        </button>
      </div>

      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-16 bg-slate-950/60 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : issues.length === 0 ? (
        <div className="p-8 text-center bg-slate-950/60 border border-slate-800/80 rounded-2xl">
          <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
          <p className="text-xs font-medium text-slate-200">Zero active defects reported</p>
          <p className="text-[11px] text-slate-500 mt-1">
            All systems and client deliverables operating with 100% operational integrity.
          </p>
        </div>
      ) : (
        <div className="bg-slate-950/60 border border-slate-800/80 rounded-2xl overflow-hidden">
          <div className="divide-y divide-slate-800/60">
            {issues.map((iss) => (
              <div key={iss.id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-slate-900/30 transition">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className={`text-[10px] font-mono px-2 py-0.5 rounded border ${getSeverityStyle(iss.severity)}`}>
                      {iss.severity}
                    </span>
                    <h4 className="text-xs font-semibold text-slate-200">{iss.title}</h4>
                  </div>
                  {iss.description && (
                    <p className="text-[11px] text-slate-400 leading-relaxed max-w-2xl">{iss.description}</p>
                  )}
                  <span className="text-[10px] text-slate-500 font-mono">
                    Reported on {new Date(iss.createdAt).toLocaleDateString()}
                  </span>
                </div>

                <div className="flex items-center gap-2 self-start md:self-auto">
                  <select
                    value={iss.status}
                    onChange={(e) => updateStatus(iss.id, e.target.value as any)}
                    className="bg-slate-900 border border-slate-800 text-slate-300 text-xs rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-slate-700 font-mono"
                  >
                    <option value="OPEN">OPEN</option>
                    <option value="INVESTIGATING">INVESTIGATING</option>
                    <option value="RESOLVED">RESOLVED</option>
                    <option value="CLOSED">CLOSED</option>
                  </select>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

