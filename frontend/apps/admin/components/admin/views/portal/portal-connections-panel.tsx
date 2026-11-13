'use client';

import React from 'react';
import { Github, Cloud, MessageSquare, CreditCard, CheckCircle2, XCircle, ArrowUpRight, Key, Sparkles } from 'lucide-react';
import { IntegrationSummary } from './portal-types';

interface ConnectionsPanelProps {
  status: IntegrationSummary | null;
  loading: boolean;
  onConnect: (provider: 'github' | 'cloudflare' | 'whatsapp' | 'razorpay') => void;
}

export function PortalConnectionsPanel({ status, loading, onConnect }: ConnectionsPanelProps) {
  const cards: Array<{
    key: 'github' | 'cloudflare' | 'whatsapp' | 'razorpay';
    provider: string;
    icon: any;
    configured: boolean;
    details: string;
    desc: string;
  }> = [
    {
      key: 'github',
      provider: 'GitHub App',
      icon: Github,
      configured: status?.github.configured ?? false,
      details: status?.github.externalId ? `Installation ID: ${status.github.externalId}` : 'Awaiting Client Setup',
      desc: 'Client connects via portal.nasven.com for AI & deployment access',
    },
    {
      key: 'cloudflare',
      provider: 'Cloudflare Pages',
      icon: Cloud,
      configured: status?.cloudflare.configured ?? false,
      details: status?.cloudflare.status || 'Not configured',
      desc: 'Pages Edge Deployments & Origin CA TLS 1.3',
    },
    {
      key: 'whatsapp',
      provider: 'WhatsApp Business',
      icon: MessageSquare,
      configured: status?.whatsapp.configured ?? false,
      details: status?.whatsapp.status || 'Not configured',
      desc: 'Meta Cloud API notifications & templates',
    },
    {
      key: 'razorpay',
      provider: 'Razorpay / Cashfree',
      icon: CreditCard,
      configured: status?.razorpay.configured ?? false,
      details: status?.razorpay.status || 'Not configured',
      desc: 'Payment collection & Webhook signature auth',
    },
  ];

  return (
    <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 backdrop-blur-sm">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
            <span>Third-Party Connections & Credentials Vault</span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              AES-256-GCM Vault
            </span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Client-owned infrastructure credentials with per-row IV & zero token persistence
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.key}
              className="bg-slate-950/70 border border-slate-800/80 rounded-xl p-4 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between">
                  <div className="w-9 h-9 rounded-lg bg-slate-800/80 flex items-center justify-center text-slate-200">
                    <Icon className="w-5 h-5" />
                  </div>
                  {loading ? (
                    <span className="w-3 h-3 rounded-full bg-slate-700 animate-pulse" />
                  ) : card.configured ? (
                    <span className="flex items-center gap-1 text-[11px] font-mono text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">
                      <CheckCircle2 className="w-3 h-3" /> ACTIVE
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-[11px] font-mono text-slate-500 bg-slate-800/50 border border-slate-700/50 px-2 py-0.5 rounded-full">
                      <XCircle className="w-3 h-3" /> UNSET
                    </span>
                  )}
                </div>

                <div className="mt-4">
                  <h4 className="text-xs font-semibold text-slate-200">{card.provider}</h4>
                  <p className="text-[11px] font-mono text-slate-400 truncate mt-0.5">
                    {loading ? 'Checking vault...' : card.details}
                  </p>
                  <p className="text-[10px] text-slate-500 mt-1.5 line-clamp-2">{card.desc}</p>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-900">
                <button
                  type="button"
                  onClick={() => onConnect(card.key)}
                  className="w-full flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg text-xs font-medium bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-slate-100 transition-colors cursor-pointer"
                >
                  {card.key === 'github' && card.configured ? (
                    <>
                      <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Inspect Repos & AI Tools</span>
                    </>
                  ) : (
                    <>
                      <Key className="w-3.5 h-3.5 text-amber-500" />
                      <span>{card.configured ? 'Rotate Credential' : 'Configure'}</span>
                    </>
                  )}
                  <ArrowUpRight className="w-3 h-3 text-slate-500" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
