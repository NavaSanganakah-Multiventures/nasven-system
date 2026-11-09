'use client';

import React from 'react';
import { Boxes, ShieldCheck, MessageSquare, PhoneCall, Zap, RefreshCw } from 'lucide-react';

export interface MarketplaceStats {
  totalCatalog: number;
  activeInstalled: number;
  messagesDispatched: number;
  voiceCallsConnected: number;
  webhooksIngested: number;
}

export type StatsData = MarketplaceStats;

interface StatsOverviewProps {
  stats: MarketplaceStats | null;
  isLoading: boolean;
  onRefresh?: () => void;
}

export const StatsOverview: React.FC<StatsOverviewProps> = ({ stats, isLoading, onRefresh }) => {
  const cards = [
    {
      label: 'Catalog Apps',
      value: stats?.totalCatalog ?? 3,
      icon: Boxes,
      color: 'from-sky-500/20 to-sky-500/5 text-sky-400 border-sky-500/30',
      iconBg: 'bg-sky-500/10 text-sky-400',
    },
    {
      label: 'Active Integrations',
      value: stats?.activeInstalled ?? 0,
      icon: ShieldCheck,
      color: 'from-emerald-500/20 to-emerald-500/5 text-emerald-400 border-emerald-500/30',
      iconBg: 'bg-emerald-500/10 text-emerald-400',
    },
    {
      label: 'Messages Dispatched',
      value: stats?.messagesDispatched ?? 0,
      icon: MessageSquare,
      color: 'from-indigo-500/20 to-indigo-500/5 text-indigo-400 border-indigo-500/30',
      iconBg: 'bg-indigo-500/10 text-indigo-400',
    },
    {
      label: 'Calls Connected',
      value: stats?.voiceCallsConnected ?? 0,
      icon: PhoneCall,
      color: 'from-amber-500/20 to-amber-500/5 text-amber-400 border-amber-500/30',
      iconBg: 'bg-amber-500/10 text-amber-400',
    },
    {
      label: 'Sub-10ms Webhooks',
      value: stats?.webhooksIngested ?? 0,
      icon: Zap,
      color: 'from-purple-500/20 to-purple-500/5 text-purple-400 border-purple-500/30',
      iconBg: 'bg-purple-500/10 text-purple-400',
    },
  ];

  return (
    <div className="relative">
      {onRefresh && (
        <div className="flex justify-end mb-2">
          <button
            onClick={onRefresh}
            disabled={isLoading}
            className="flex items-center gap-1.5 text-[11px] text-slate-400 hover:text-slate-200 px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 transition-colors"
          >
            <RefreshCw className={`w-3 h-3 ${isLoading ? 'animate-spin text-sky-400' : ''}`} />
            <span>Refresh Telemetry</span>
          </button>
        </div>
      )}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className={`p-4 rounded-2xl bg-gradient-to-br ${card.color} border shadow-lg backdrop-blur-md transition-all hover:scale-[1.02]`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-medium text-slate-400">{card.label}</span>
                <div className={`p-1.5 rounded-lg ${card.iconBg}`}>
                  <Icon className="w-3.5 h-3.5" />
                </div>
              </div>
              <div className="text-xl sm:text-2xl font-extrabold text-white font-mono">
                {isLoading ? '...' : card.value}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
