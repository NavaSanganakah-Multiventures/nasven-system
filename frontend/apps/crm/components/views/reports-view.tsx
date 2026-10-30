'use client';

import React, { useState, useMemo } from 'react';
import {
  BarChart3,
  TrendingUp,
  Download,
  Share2,
  Calendar,
  Layers,
  MapPin,
  CheckCircle,
} from 'lucide-react';
import { useCrm } from '@/lib/crm-context';
import { TerritoryGlobe3D } from '../3d/territory-globe-3d';

export function ReportsView() {
  const { contacts, stats, exportCsv } = useCrm();
  const [selectedTerritory, setSelectedTerritory] = useState('ALL');

  // Compute Source Attribution
  // ⚡ Bolt Optimization: Memoize complex source mapping and rate calculation to avoid O(n) work on every render
  const sourcesList = useMemo(() => {
    const sourcesMap: Record<string, { count: number; converted: number }> = {};
    contacts.forEach((c) => {
      const src = String(c.custom_fields.source || 'Direct Inbound');
      if (!sourcesMap[src]) sourcesMap[src] = { count: 0, converted: 0 };
      sourcesMap[src].count++;
      if (c.lead_status === 'CONVERTED') {
        sourcesMap[src].converted++;
      }
    });

    return Object.entries(sourcesMap).map(([name, data]) => ({
      name,
      count: data.count,
      converted: data.converted,
      rate: data.count > 0 ? Math.round((data.converted / data.count) * 100) : 0,
    }));
  }, [contacts]);

  // Funnel Stage Step Rates
  const funnelSteps = [
    { label: '01. New Inbound', count: stats.new, color: 'bg-sky-500' },
    { label: '02. Initial Contact', count: stats.contacted, color: 'bg-amber-500' },
    { label: '03. Qualified / Hot', count: stats.qualified, color: 'bg-purple-500' },
    { label: '04. Proposal Dispatched', count: stats.proposalSent, color: 'bg-indigo-500' },
    { label: '05. Converted Customer', count: stats.converted, color: 'bg-emerald-500' },
  ];

  return (
    <div className="space-y-6">
      {/* Executive Report Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-neutral-900 p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 shadow-xs">
        <div>
          <h2 className="text-sm font-bold text-neutral-900 dark:text-white">
            Sales Performance & Conversion Intelligence
          </h2>
          <p className="text-xs text-neutral-500">
            Real-time stage velocity, lead source ROI, and institutional territory distribution
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={exportCsv}
            className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-sky-600 hover:bg-sky-500 rounded-lg shadow-sm transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Full CSV</span>
          </button>
        </div>
      </div>

      {/* Grid: Funnel Analysis & 3D Territory Globe */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Funnel Velocity Card */}
        <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-neutral-900 dark:text-white">
              Pipeline Conversion Funnel
            </h3>
            <span className="font-mono text-xs text-emerald-500 font-semibold tabular-nums">
              Overall: {stats.conversionRate}% Conversion
            </span>
          </div>

          <div className="space-y-3 pt-2">
            {funnelSteps.map((step, idx) => {
              const maxCount = Math.max(...funnelSteps.map((s) => s.count), 1);
              const percentOfMax = Math.round((step.count / maxCount) * 100);

              return (
                <div key={idx} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-neutral-700 dark:text-neutral-300 font-medium">
                      {step.label}
                    </span>
                    <span className="font-mono tabular-nums font-bold text-neutral-900 dark:text-white">
                      {step.count} Leads
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-neutral-100 dark:bg-neutral-800 overflow-hidden">
                    <div
                      className={`h-full ${step.color} transition-all duration-500 rounded-full`}
                      style={{ width: `${Math.max(8, percentOfMax)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800 text-[11px] text-neutral-500">
            * Converted deals include enterprise Gurukul ERP, hardware lab supplies, and multi-campus sync licenses.
          </div>
        </div>

        {/* 3D Institutional Territory Network */}
        <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs flex flex-col justify-between">
          <TerritoryGlobe3D
            activeCity={selectedTerritory}
            onSelectCity={setSelectedTerritory}
          />
        </div>
      </div>

      {/* Lead Source Attribution Matrix */}
      <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs">
        <h3 className="text-xs font-bold text-neutral-900 dark:text-white mb-3">
          Channel & Lead Source Performance Matrix
        </h3>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-neutral-50 dark:bg-neutral-800/80 border-b border-neutral-200 dark:border-neutral-800 text-neutral-500 uppercase tracking-wider text-[10px]">
              <tr>
                <th className="py-2.5 px-3">Lead Inbound Channel</th>
                <th className="py-2.5 px-3">Total Leads</th>
                <th className="py-2.5 px-3">Converted Won</th>
                <th className="py-2.5 px-3">Win Rate</th>
                <th className="py-2.5 px-3 text-right">Performance Indicator</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
              {sourcesList.map((src, i) => (
                <tr key={i} className="hover:bg-neutral-50 dark:hover:bg-neutral-800/40">
                  <td className="py-2.5 px-3 font-semibold text-neutral-900 dark:text-white">
                    {src.name}
                  </td>
                  <td className="py-2.5 px-3 font-mono tabular-nums">
                    {src.count}
                  </td>
                  <td className="py-2.5 px-3 font-mono tabular-nums text-emerald-600 dark:text-emerald-400 font-bold">
                    {src.converted}
                  </td>
                  <td className="py-2.5 px-3 font-mono tabular-nums font-bold">
                    {src.rate}%
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <span
                      className={`text-[11px] font-mono ${
                        src.rate >= 30
                          ? 'text-emerald-500'
                          : src.rate >= 15
                          ? 'text-sky-500'
                          : 'text-neutral-400'
                      }`}
                    >
                      {src.rate >= 30 ? 'High ROI Channel' : src.rate >= 15 ? 'Moderate' : 'Nurture Required'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
