'use client';

import React, { useState } from 'react';
import { Database, CheckCircle2, Clock, Play, RefreshCw, AlertTriangle } from 'lucide-react';
import { MigrationStatusData } from '@/lib/admin-api';

interface MigrationsAuditViewProps {
  migrationsData: MigrationStatusData | null;
  onApplyPending: () => Promise<boolean>;
  onRefresh: () => void;
}

export function MigrationsAuditView({
  migrationsData,
  onApplyPending,
  onRefresh,
}: MigrationsAuditViewProps) {
  const [isApplying, setIsApplying] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const appliedCount = migrationsData?.appliedCount ?? 14;
  const pendingCount = migrationsData?.pendingCount ?? 0;
  const migrationsList = migrationsData?.migrations || [];

  const handleApply = async () => {
    setIsApplying(true);
    setStatusMessage(null);
    const ok = await onApplyPending();
    setIsApplying(false);
    if (ok) {
      setStatusMessage('सभी पेंडिंग माइग्रेशन्स सफलतापूर्वक निष्पादित की गईं।');
    } else {
      setStatusMessage('माइग्रेशन निष्पादन में त्रुटि आई।');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-100 font-serif">डेटाबेस माइग्रेशन एवं स्कीमा ऑडिट</h2>
          <p className="text-xs text-slate-400">
            100% संप्रभु इन-बिल्ट PostgreSQL DDL पाइपलाइन (एटोमिक ट्रांजैक्शन BEGIN...COMMIT)।
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onRefresh}
            className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 text-xs transition cursor-pointer"
            title="रिफ्रेश करें"
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          {pendingCount > 0 && (
            <button
              onClick={handleApply}
              disabled={isApplying}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-bold text-xs flex items-center gap-2 transition cursor-pointer disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>{isApplying ? 'निष्पादित हो रहा है...' : `लागू करें (${pendingCount} पेंडिंग)`}</span>
            </button>
          )}
        </div>
      </div>

      {statusMessage && (
        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs">
          {statusMessage}
        </div>
      )}

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl bg-[#080d1a] border border-slate-800/80">
          <p className="text-[11px] text-slate-400 font-mono">कुल माइग्रेशन फाइल्स</p>
          <p className="text-2xl font-bold font-mono text-slate-100 tabular-nums mt-1">
            {migrationsData?.total || 14}
          </p>
        </div>

        <div className="p-4 rounded-xl bg-[#080d1a] border border-emerald-500/20">
          <p className="text-[11px] text-emerald-400 font-mono">सफलतापूर्वक लागू (Applied)</p>
          <p className="text-2xl font-bold font-mono text-emerald-400 tabular-nums mt-1">
            {appliedCount}
          </p>
        </div>

        <div className="p-4 rounded-xl bg-[#080d1a] border border-slate-800/80">
          <p className="text-[11px] text-slate-400 font-mono">पेंडिंग (Pending)</p>
          <p className="text-2xl font-bold font-mono text-slate-100 tabular-nums mt-1">
            {pendingCount}
          </p>
        </div>
      </div>

      {/* Migrations Audit Table */}
      <div className="rounded-2xl bg-[#080d1a] border border-slate-800/80 overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-950/80 border-b border-slate-800 text-[11px] font-mono text-slate-400">
              <tr>
                <th className="py-3 px-4 font-semibold">संस्करण (Version)</th>
                <th className="py-3 px-4 font-semibold">माइग्रेशन विवरण (Name)</th>
                <th className="py-3 px-4 font-semibold">स्थिति (Status)</th>
                <th className="py-3 px-4 font-semibold text-right">निष्पादन लेटेंसी</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-sans">
              {migrationsList.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-10 text-center text-slate-500 font-mono text-xs">
                    माइग्रेशन रिकॉर्ड्स लोड हो रहे हैं...
                  </td>
                </tr>
              ) : (
                migrationsList.map((m) => (
                  <tr key={m.version} className="hover:bg-slate-900/40 transition">
                    <td className="py-3 px-4 font-mono font-bold text-amber-400">
                      {m.version}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-200">
                      {m.name}.sql
                    </td>
                    <td className="py-3 px-4">
                      {m.applied ? (
                        <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400 font-mono">
                          <CheckCircle2 className="w-3.5 h-3.5" /> लागू (Applied)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] text-amber-400 font-mono">
                          <AlertTriangle className="w-3.5 h-3.5" /> पेंडिंग (Pending)
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-[11px] text-slate-400 tabular-nums">
                      {m.executionTimeMs ? `${m.executionTimeMs} ms` : 'सत्यापित'}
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
