'use client';

import React from 'react';
import {
  Users,
  Target,
  TrendingUp,
  Sparkles,
  Plus,
  Download,
  ArrowRight,
  Flame,
} from 'lucide-react';
import { useCrm } from '@/lib/crm-context';
import { PipelineFunnel3D } from '../3d/pipeline-funnel-3d';
import { LeadStatus } from '@/lib/types';

export function DashboardView() {
  const {
    stats,
    contacts,
    setIsCreateModalOpen,
    setActiveContact,
    setActiveTab,
    setStatusFilter,
    statusFilter,
    exportCsv,
  } = useCrm();

  const stageCounts: Record<LeadStatus, number> = {
    NEW: stats.new,
    CONTACTED: stats.contacted,
    QUALIFIED: stats.qualified,
    PROPOSAL_SENT: stats.proposalSent,
    CONVERTED: stats.converted,
    LOST: stats.lost,
  };

  const handleStageSelect = (stage: LeadStatus) => {
    setStatusFilter(stage);
    setActiveTab('pipeline');
  };

  const highPriorityLeads = contacts
    .filter((c) => c.custom_fields.qualityTier === 'HOT' || (c.custom_fields.leadScore || 0) >= 80)
    .slice(0, 5);

  return (
    <div className="space-y-6">
      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Leads */}
        <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs">
          <div className="flex items-center justify-between text-neutral-500 mb-2">
            <span className="text-xs font-medium">Total Inbound Leads</span>
            <Users className="w-4 h-4 text-sky-500" />
          </div>
          <div className="text-2xl font-bold text-neutral-900 dark:text-white font-mono tabular-nums">
            {stats.total}
          </div>
          <div className="text-[11px] text-neutral-500 mt-1">
            Active institutions & contacts
          </div>
        </div>

        {/* Qualified Hot Leads */}
        <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs">
          <div className="flex items-center justify-between text-neutral-500 mb-2">
            <span className="text-xs font-medium">Qualified Hot Leads</span>
            <Flame className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-bold text-neutral-900 dark:text-white font-mono tabular-nums">
            {stats.hotLeadsCount}
          </div>
          <div className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-1">
            High purchase intent score $\ge 80$
          </div>
        </div>

        {/* Conversion Rate */}
        <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs">
          <div className="flex items-center justify-between text-neutral-500 mb-2">
            <span className="text-xs font-medium">Pipeline Conversion</span>
            <TrendingUp className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-bold text-neutral-900 dark:text-white font-mono tabular-nums">
            {stats.conversionRate}%
          </div>
          <div className="text-[11px] text-neutral-500 mt-1">
            {stats.converted} converted won deals
          </div>
        </div>

        {/* AI Analyzed Leads */}
        <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs">
          <div className="flex items-center justify-between text-neutral-500 mb-2">
            <span className="text-xs font-medium">AI Analyzed Leads</span>
            <Sparkles className="w-4 h-4 text-indigo-500" />
          </div>
          <div className="text-2xl font-bold text-neutral-900 dark:text-white font-mono tabular-nums">
            {stats.aiAnalyzedCount}
          </div>
          <div className="text-[11px] text-neutral-500 mt-1">
            Automated intelligence scored
          </div>
        </div>
      </div>

      {/* 3D Pipeline Funnel Interactive Section */}
      <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-sm font-bold text-neutral-900 dark:text-white">
              3D Interactive Sales Pipeline Funnel
            </h2>
            <p className="text-xs text-neutral-500">
              Volumetric stage distribution · Orbit, zoom, or click stages to filter deals
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsCreateModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-sky-600 hover:bg-sky-500 rounded-lg shadow-sm transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>+ New Lead</span>
            </button>
            <button
              onClick={exportCsv}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-300 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded-lg transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export</span>
            </button>
          </div>
        </div>

        {/* 3D Canvas */}
        <PipelineFunnel3D
          stageCounts={stageCounts}
          onSelectStage={handleStageSelect}
          activeStage={statusFilter}
        />
      </div>

      {/* High Priority Leads & Quick Pipeline Access */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* High Priority Table */}
        <div className="lg:col-span-2 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Flame className="w-4 h-4 text-amber-500" />
              <h3 className="text-xs font-bold text-neutral-900 dark:text-white">
                High Priority Hot Leads
              </h3>
            </div>
            <button
              onClick={() => setActiveTab('contacts')}
              className="flex items-center gap-1 text-xs text-sky-500 hover:text-sky-400 font-medium"
            >
              <span>View All</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
            {highPriorityLeads.map((c) => (
              <div
                key={c.id}
                onClick={() => setActiveContact(c)}
                className="py-2.5 flex items-center justify-between hover:bg-neutral-50 dark:hover:bg-neutral-800/40 px-2 rounded-lg cursor-pointer transition-colors text-xs"
              >
                <div>
                  <div className="font-semibold text-neutral-900 dark:text-white">
                    {c.first_name} {c.last_name}
                  </div>
                  <div className="text-[11px] text-neutral-500">
                    {c.custom_fields.institutionName || 'Institutional Contact'} · {c.custom_fields.city || 'MP'}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <span className="font-mono text-emerald-500 font-bold tabular-nums">
                      {c.custom_fields.leadScore ?? 85}/100
                    </span>
                    <span className="block text-[10px] text-neutral-400 font-mono">
                      {c.lead_status}
                    </span>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-neutral-400" />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Pipeline Stage Quick Breakdown */}
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4 shadow-xs flex flex-col justify-between">
          <div>
            <h3 className="text-xs font-bold text-neutral-900 dark:text-white mb-3">
              Pipeline Stage Breakdown
            </h3>
            <div className="space-y-2 text-xs">
              {Object.entries(stageCounts).map(([stage, count]) => (
                <div
                  key={stage}
                  onClick={() => handleStageSelect(stage as LeadStatus)}
                  className="flex items-center justify-between p-2 rounded-lg hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer transition-colors"
                >
                  <span className="text-neutral-600 dark:text-neutral-300 font-medium">
                    {stage}
                  </span>
                  <span className="font-mono tabular-nums font-bold text-neutral-900 dark:text-white">
                    {count}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <button
            onClick={() => setActiveTab('pipeline')}
            className="w-full mt-4 py-2 text-xs font-medium text-center rounded-lg border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-800 dark:text-neutral-200 transition-colors"
          >
            Open Interactive Kanban Board
          </button>
        </div>
      </div>
    </div>
  );
}
