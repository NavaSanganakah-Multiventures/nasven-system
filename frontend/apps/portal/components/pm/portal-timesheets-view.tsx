'use client';

import React from 'react';
import { Clock, Plus, DollarSign, Calendar, CheckCircle2 } from 'lucide-react';

interface Timelog {
  id: string;
  userName?: string;
  logDate: string;
  hours: number;
  isBillable: boolean;
  notes?: string;
}

interface PortalTimesheetsViewProps {
  timelogs: Timelog[];
  summary: { totalHours: number; billableHours: number };
  loading: boolean;
  onAddTimelog: () => void;
}

export function PortalTimesheetsView({
  timelogs,
  summary,
  loading,
  onAddTimelog,
}: PortalTimesheetsViewProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
            <Clock className="w-4 h-4 text-emerald-400" />
            <span>Timesheets & Effort Telemetry</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Real-time effort accounting, sprint hour tracking, and transparent billable logs.
          </p>
        </div>
        <button
          onClick={onAddTimelog}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-medium text-xs shadow-lg shadow-emerald-500/20 transition cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Log Work Hours</span>
        </button>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-slate-950/60 border border-slate-800/80 p-4 rounded-xl">
          <span className="text-[11px] font-mono text-slate-400 uppercase tracking-wider block">Total Effort</span>
          <span className="text-2xl font-bold font-mono text-slate-100 mt-1 block">
            {summary.totalHours} <span className="text-xs text-slate-400 font-normal">hrs</span>
          </span>
        </div>

        <div className="bg-slate-950/60 border border-slate-800/80 p-4 rounded-xl">
          <span className="text-[11px] font-mono text-emerald-400 uppercase tracking-wider block">Billable Hours</span>
          <span className="text-2xl font-bold font-mono text-emerald-400 mt-1 block">
            {summary.billableHours} <span className="text-xs text-emerald-500 font-normal">hrs</span>
          </span>
        </div>

        <div className="bg-slate-950/60 border border-slate-800/80 p-4 rounded-xl">
          <span className="text-[11px] font-mono text-sky-400 uppercase tracking-wider block">Logged Entries</span>
          <span className="text-2xl font-bold font-mono text-sky-400 mt-1 block">
            {timelogs.length} <span className="text-xs text-sky-500 font-normal">logs</span>
          </span>
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-12 bg-slate-950/60 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : timelogs.length === 0 ? (
        <div className="p-8 text-center bg-slate-950/60 border border-slate-800/80 rounded-2xl">
          <Clock className="w-8 h-8 text-slate-600 mx-auto mb-2" />
          <p className="text-xs font-medium text-slate-300">No time logs submitted yet</p>
          <p className="text-[11px] text-slate-500 mt-1">
            Engineers and clients can log work sessions to monitor velocity transparently.
          </p>
        </div>
      ) : (
        <div className="bg-slate-950/60 border border-slate-800/80 rounded-2xl overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 font-mono text-[11px]">
                <th className="p-3 font-medium">Date</th>
                <th className="p-3 font-medium">Member</th>
                <th className="p-3 font-medium">Hours</th>
                <th className="p-3 font-medium">Type</th>
                <th className="p-3 font-medium">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {timelogs.map((t) => (
                <tr key={t.id} className="text-slate-300 hover:bg-slate-900/30 transition">
                  <td className="p-3 font-mono text-slate-400 text-[11px]">{t.logDate}</td>
                  <td className="p-3 font-medium text-slate-200">{t.userName || 'Engineer'}</td>
                  <td className="p-3 font-mono font-semibold text-emerald-400">{t.hours} hrs</td>
                  <td className="p-3">
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded border ${
                        t.isBillable
                          ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                          : 'bg-slate-800 text-slate-400 border-slate-700'
                      }`}
                    >
                      {t.isBillable ? 'Billable' : 'Internal'}
                    </span>
                  </td>
                  <td className="p-3 text-slate-400 max-w-xs truncate">{t.notes || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

