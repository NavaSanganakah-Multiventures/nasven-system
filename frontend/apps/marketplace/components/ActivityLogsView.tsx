'use client';

import React, { useState } from 'react';
import { Phone, MessageSquare, ArrowDownLeft, ArrowUpRight, Search, RefreshCw, Eye, X, ShieldCheck } from 'lucide-react';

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
  const [selectedChannel, setSelectedChannel] = useState('ALL');
  const [selectedDirection, setSelectedDirection] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [inspectLog, setInspectLog] = useState<ActivityLog | null>(null);

  const filteredLogs = logs.filter((log) => {
    const matchesChannel = selectedChannel === 'ALL' || log.channel === selectedChannel;
    const matchesDirection = selectedDirection === 'ALL' || log.direction === selectedDirection;
    const party = (log.recipient || log.sender || '').toLowerCase();
    const ref = (log.externalRefId || '').toLowerCase();
    const query = searchQuery.toLowerCase();
    const matchesSearch = !query || party.includes(query) || ref.includes(query);
    return matchesChannel && matchesDirection && matchesSearch;
  });

  return (
    <div className="rounded-3xl bg-slate-900/70 border border-slate-800 shadow-2xl overflow-hidden backdrop-blur-md">
      {/* Top Filter Bar */}
      <div className="p-4 sm:p-5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
            <span>Communication & Webhook Audit Trail</span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              Live Real-Time
            </span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Immutable log recording inbound webhook deliveries and outbound dispatches across all extensions
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search phone / ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 pr-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-500 transition-colors w-40 sm:w-48"
            />
          </div>

          <select
            value={selectedChannel}
            onChange={(e) => setSelectedChannel(e.target.value)}
            className="px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-300 focus:outline-none focus:border-sky-500 transition-colors"
          >
            <option value="ALL">All Channels</option>
            <option value="WHATSAPP">WhatsApp</option>
            <option value="VOICE_CALL">Voice Calls</option>
            <option value="ARATTAI">Arattai</option>
            <option value="SMS">SMS</option>
          </select>

          <select
            value={selectedDirection}
            onChange={(e) => setSelectedDirection(e.target.value)}
            className="px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-300 focus:outline-none focus:border-sky-500 transition-colors"
          >
            <option value="ALL">All Directions</option>
            <option value="OUTBOUND">Outbound</option>
            <option value="INBOUND">Inbound</option>
          </select>

          <button
            onClick={onRefresh}
            disabled={isLoading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-300 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-950/70 text-slate-400 border-b border-slate-800 uppercase tracking-wider font-mono text-[10px]">
            <tr>
              <th className="py-3 px-4">Channel</th>
              <th className="py-3 px-4">Direction</th>
              <th className="py-3 px-4">Contact (Phone / ID)</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4">Extension</th>
              <th className="py-3 px-4">Timestamp</th>
              <th className="py-3 px-4 text-right">Inspect</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60 font-sans">
            {filteredLogs.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-12 text-center text-slate-500">
                  {isLoading ? 'Loading logs...' : 'No activity records match your filter criteria.'}
                </td>
              </tr>
            ) : (
              filteredLogs.map((log) => (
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
                  <td className="py-3 px-4 text-right">
                    <button
                      onClick={() => setInspectLog(log)}
                      className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-sky-400 transition-colors"
                      title="Inspect Payload"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Inspect Modal */}
      {inspectLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-fade-in">
          <div className="w-full max-w-lg rounded-3xl bg-slate-900 border border-slate-800 shadow-2xl p-6 text-slate-100">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <div>
                <h3 className="font-bold text-sm text-white flex items-center gap-2">
                  <span>Event Payload Inspection</span>
                </h3>
                <p className="text-xs text-slate-400 font-mono mt-0.5">ID: {inspectLog.id}</p>
              </div>
              <button
                onClick={() => setInspectLog(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
                <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                  <span className="text-slate-500">Channel:</span> <span className="text-slate-200">{inspectLog.channel}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                  <span className="text-slate-500">Direction:</span> <span className="text-slate-200">{inspectLog.direction}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                  <span className="text-slate-500">Reference:</span> <span className="text-slate-200">{inspectLog.externalRefId || 'N/A'}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                  <span className="text-slate-500">Status:</span> <span className="text-emerald-400">{inspectLog.status}</span>
                </div>
              </div>

              <div>
                <span className="text-xs font-semibold text-slate-300 mb-1 block">Payload Data:</span>
                <pre className="p-3 rounded-xl bg-slate-950 border border-slate-800 font-mono text-[11px] text-sky-300 max-h-56 overflow-y-auto">
                  {JSON.stringify(inspectLog.payloadSummary || {}, null, 2)}
                </pre>
              </div>
            </div>

            <div className="mt-5 pt-3 border-t border-slate-800 flex justify-end">
              <button
                onClick={() => setInspectLog(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
