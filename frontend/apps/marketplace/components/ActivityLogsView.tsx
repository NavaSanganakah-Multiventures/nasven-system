'use client';

import React from 'react';
import { Phone, MessageSquare, ArrowDownLeft, ArrowUpRight, Clock, ShieldCheck } from 'lucide-react';

export interface ActivityLog {
  id: string;
  channel: string;
  direction: string;
  recipient?: string;
  sender?: string;
  status: string;
  durationSeconds?: number;
  externalRefId?: string;
  payloadSummary?: any;
  createdAt: string;
  extensionName: string;
  extensionSlug: string;
}

interface ActivityLogsViewProps {
  logs: ActivityLog[];
  isLoading: boolean;
  onRefresh: () => void;
}

export const ActivityLogsView: React.FC<ActivityLogsViewProps> = ({ logs, isLoading, onRefresh }) => {
  return (
    <div className="rounded-2xl bg-slate-900/70 border border-slate-800 shadow-xl overflow-hidden backdrop-blur-md">
      <div className="p-4 border-b border-slate-800 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-slate-100">Live Communication & Webhook Audit Log</h3>
          <p className="text-xs text-slate-400 mt-0.5">Real-time sub-10ms event tracking across all installed extensions</p>
        </div>
        <button
          onClick={onRefresh}
          disabled={isLoading}
          className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-300 transition-colors disabled:opacity-50"
        >
          {isLoading ? 'Refreshing...' : 'Refresh Logs'}
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-950/70 text-slate-400 border-b border-slate-800 uppercase tracking-wider font-mono text-[10px]">
            <tr>
              <th className="py-3 px-4">Channel / Type</th>
              <th className="py-3 px-4">Direction</th>
              <th className="py-3 px-4">Party (Phone / ID)</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4">Extension</th>
              <th className="py-3 px-4">Timestamp</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60 font-sans">
            {logs.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-slate-500">
                  No communication or webhook activity recorded yet.
                </td>
              </tr>
            ) : (
              logs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-800/40 transition-colors">
                  <td className="py-3 px-4 font-medium flex items-center gap-2">
                    {log.channel === 'VOICE_CALL' ? (
                      <div className="p-1.5 rounded-lg bg-sky-500/10 text-sky-400">
                        <Phone className="w-3.5 h-3.5" />
                      </div>
                    ) : (
                      <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400">
                        <MessageSquare className="w-3.5 h-3.5" />
                      </div>
                    )}
                    <span className="text-slate-200">{log.channel}</span>
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        log.direction === 'INBOUND'
                          ? 'bg-purple-500/10 text-purple-400 border border-purple-500/20'
                          : 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                      }`}
                    >
                      {log.direction === 'INBOUND' ? (
                        <ArrowDownLeft className="w-3 h-3" />
                      ) : (
                        <ArrowUpRight className="w-3 h-3" />
                      )}
                      {log.direction}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-300">
                    {log.direction === 'INBOUND' ? log.sender : log.recipient}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        log.status === 'SENT' || log.status === 'DELIVERED' || log.status === 'COMPLETED'
                          ? 'bg-emerald-500/10 text-emerald-400'
                          : 'bg-amber-500/10 text-amber-400'
                      }`}
                    >
                      {log.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-slate-400">{log.extensionName || log.extensionSlug}</td>
                  <td className="py-3 px-4 text-slate-400 font-mono text-[11px]">
                    {new Date(log.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

