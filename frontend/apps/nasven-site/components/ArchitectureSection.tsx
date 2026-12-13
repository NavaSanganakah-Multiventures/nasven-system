'use client';

import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  Server, 
  Database, 
  Radio, 
  ShieldCheck, 
  Layers, 
  Zap, 
  ArrowRight, 
  Lock, 
  Terminal,
  Activity,
  Cpu
} from 'lucide-react';
import { ClaimLabel } from './ClaimLabel';
import type { ClaimStatus } from './types';

export function ArchitectureSection() {
  const [activeTab, setActiveTab] = useState<'edge' | 'd1' | 'durable' | 'sso'>('edge');

  const architectures: Record<'edge' | 'd1' | 'durable' | 'sso', {
    title: string;
    subtitle: string;
    description: string;
    details: string[];
    tag: string;
    metric: string;
    status: ClaimStatus;
  }> = {
    edge: {
      title: 'Sovereign Architecture Overview',
      subtitle: 'Private Beta — deployed stack today, own runtime on the roadmap',
      description: 'Private Beta. What runs today: every frontend is a Cloudflare Worker (OpenNext); the API and heavy worker run as Docker containers on our own Linux VPS in India behind Caddy and a Cloudflare Tunnel. Our own scale-to-zero runtime is on the roadmap.',
      details: [
        'Today: frontends on Cloudflare Workers (OpenNext), API on our own VPS via Docker Compose',
        'Today: TLS termination and routing by Caddy on our own VPS; public traffic enters via Cloudflare Tunnel',
        'Target: micro-runtimes near end-users with minimal latency (planned, unbuilt)'
      ],
      tag: 'Compute Layer',
      metric: 'Target < 8ms — unbuilt',
      status: 'ROADMAP'
    },
    d1: {
      title: 'Managed PostgreSQL (Neon)',
      subtitle: 'One PostgreSQL database — same SQL everywhere',
      description: 'Production data lives in a single managed PostgreSQL database (Neon), reached through a portable adapter with parameterized queries. The same SQL and additive migrations run locally and in production.',
      details: [
        'All queries parameterized ($1 placeholders); no dialect lock-in',
        'Additive numbered migrations with checksum drift verification in CI',
        'Org-scoped B-tree indexes on operational tables for bounded lookups'
      ],
      tag: 'Database Layer',
      metric: 'PostgreSQL (Neon, single database)',
      status: 'LIVE'
    },
    durable: {
      title: 'Stateful Real-Time Actor Fabric',
      subtitle: 'Low-Latency WebSocket Coordination & Media Signaling',
      description: 'Real-time features (consultation calls, live reader updates) run over WebSockets/WebRTC with durable state in PostgreSQL. A dedicated actor fabric is in beta.',
      details: [
        'Embedded relational storage state within each distributed real-time actor',
        'Direct real-time WebSocket connection multiplexing for collaborative apps',
        'Deterministic call ringing states and ephemeral signaling protocol'
      ],
      tag: 'State & Real-time',
      metric: 'WebSocket — latency unmeasured',
      status: 'BETA'
    },
    sso: {
      title: 'Nasven Unified Single Sign-On (SSO)',
      subtitle: 'Centralized Cryptographic Identity Token Gate',
      description: 'Single cryptographic identity fabric securing every Nasven service, with email one-time-code two-factor verification and enterprise OAuth.',
      details: [
        'OIDC single sign-on: RS256 id_tokens with published JWKS, short-lived access tokens bound to server-side sessions',
        'Hybrid authentication: Enterprise Social OAuth and email one-time-code two-factor verification',
        'Granular role-based access control (RBAC) across educational, social, and cloud platforms'
      ],
      tag: 'Security & Auth',
      metric: 'OIDC RS256 id_tokens + JWKS',
      status: 'BETA'
    }
  };

  const current = architectures[activeTab];

  return (
    <section 
      id="infrastructure" 
      className="py-24 sm:py-32 relative bg-[#070b14] border-t border-slate-800/80"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-12 border-b border-slate-800">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-cyan-500/30 bg-cyan-950/20 text-xs font-mono text-cyan-300 uppercase tracking-widest mb-3">
              <Cpu className="w-3.5 h-3.5 text-cyan-400" />
              <span>Technical Foundations</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
              Enterprise Edge Architecture
            </h2>
            <p className="mt-2 text-slate-300 text-sm sm:text-base max-w-xl">
              Target state and current state, side by side. Nothing on this page is a measured guarantee — every layer carries a LIVE / BETA / ROADMAP label.
            </p>
          </div>

          <div className="text-xs font-mono text-slate-400">
            Unit of: <span className="whitespace-nowrap font-medium text-cyan-400">NavaSanganakah Multiventures (OPC) Private Limited</span>
          </div>
        </div>

        {/* Interactive Architecture Tabs */}
        <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* Navigation selectors (4 cols) */}
          <div className="lg:col-span-4 flex flex-col gap-2.5">
            {[
              { id: 'edge', title: 'Distributed Serverless Compute', icon: Server, badge: 'Compute' },
              { id: 'd1', title: 'Distributed Relational Database', icon: Database, badge: 'Relational' },
              { id: 'durable', title: 'Stateful Real-Time Actors', icon: Radio, badge: 'Real-time' },
              { id: 'sso', title: 'Unified Nasven SSO Gate', icon: Lock, badge: 'Identity' }
            ].map((tab) => {
              const Icon = tab.icon;
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  id={`arch-tab-${tab.id}`}
                  type="button"
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`w-full p-4 rounded-xl text-left transition-all flex items-center justify-between border cursor-pointer ${
                    isSelected
                      ? 'bg-slate-900 border-cyan-500/60 shadow-lg shadow-cyan-950/40 text-white'
                      : 'bg-slate-950/60 border-slate-800/80 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-lg ${isSelected ? 'bg-cyan-500/20 text-cyan-300' : 'bg-slate-900 text-slate-400'}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold">{tab.title}</div>
                      <div className="text-[11px] font-mono text-slate-400">{tab.badge}</div>
                    </div>
                  </div>
                  <ArrowRight className={`w-4 h-4 ${isSelected ? 'text-cyan-400 translate-x-0.5' : 'text-slate-600'}`} />
                </button>
              );
            })}
          </div>

          {/* Display Details Panel (8 cols) */}
          <div className="lg:col-span-8">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className="p-6 sm:p-8 rounded-2xl bg-gradient-to-b from-slate-900 to-[#080e1b] border border-slate-800 shadow-xl"
            >
              <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-slate-800">
                <div>
                  <span className="text-[11px] font-mono uppercase tracking-widest text-cyan-400">{current.tag}</span>
                  <h3 className="text-xl sm:text-2xl font-bold text-white mt-1">{current.title}</h3>
                  <div className="text-sm text-cyan-300 font-medium">{current.subtitle}</div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="px-3 py-1.5 rounded-lg bg-cyan-950/60 border border-cyan-500/40 text-xs font-mono text-cyan-300">
                    {current.metric}
                  </div>
                  <ClaimLabel status={current.status} />
                </div>
              </div>

              <p className="mt-5 text-sm sm:text-base text-slate-300 leading-relaxed font-normal">
                {current.description}
              </p>

              <div className="mt-6 space-y-3">
                {current.details.map((detail, idx) => (
                  <div key={idx} className="flex items-start gap-3 p-3 rounded-xl bg-slate-950/60 border border-slate-800/60">
                    <Zap className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                    <span className="text-xs sm:text-sm text-slate-300">{detail}</span>
                  </div>
                ))}
              </div>

              {/* Status info bar */}
              <div className="mt-8 pt-5 border-t border-slate-800/80 flex flex-wrap items-center justify-between text-xs text-slate-400 gap-3">
                <span className="flex items-center gap-1.5">
                  <span className={`w-2 h-2 rounded-full ${current.status === 'LIVE' ? 'bg-emerald-400' : current.status === 'BETA' ? 'bg-amber-400' : 'bg-slate-400'}`} />
                  {current.status === 'LIVE' && 'Running in production today'}
                  {current.status === 'BETA' && 'Running with limited scope — not yet at production scale'}
                  {current.status === 'ROADMAP' && 'Planned — not in production yet'}
                </span>
                <span className="font-mono text-slate-300">
                  Unit of: <span className="whitespace-nowrap font-medium text-cyan-300">NavaSanganakah Multiventures (OPC) Private Limited</span>
                </span>
              </div>
            </motion.div>
          </div>

        </div>

      </div>
    </section>
  );
}
