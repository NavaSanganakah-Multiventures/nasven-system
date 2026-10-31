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

export function ArchitectureSection() {
  const [activeTab, setActiveTab] = useState<'edge' | 'd1' | 'durable' | 'sso'>('edge');

  const architectures = {
    edge: {
      title: 'Global Distributed Serverless Runtimes',
      subtitle: 'Instant Cold-Start Distributed Compute',
      description: 'Zero-overhead compute instantiated in under 8ms across 310+ worldwide edge locations, eliminating centralized cold start bottlenecks.',
      details: [
        'Distributed micro-runtimes executing near end-users with minimal latency',
        'Sub-millisecond TLS handshake termination at nearest metro edge',
        'Built-in geo-routing and automated DDoS mitigation at wire speed'
      ],
      tag: 'Compute Layer',
      metric: '< 8ms Cold Start'
    },
    d1: {
      title: 'Distributed Relational Edge Database',
      subtitle: 'Persistent Relational Storage & Global Read Cache',
      description: 'Edge-native transactional SQL storage engine offering ACID guarantees with automated read replication near user edge nodes.',
      details: [
        'Relational queries executed directly at edge nodes with distributed read-replication',
        'Automated database migration tracking via structured SQL definitions',
        'High-density write serialization and global consistency protocols'
      ],
      tag: 'Database Layer',
      metric: 'High-Speed SQL'
    },
    durable: {
      title: 'Stateful Real-Time Actor Fabric',
      subtitle: 'Low-Latency WebSocket Coordination & Media Signaling',
      description: 'Globally coordinated in-memory actors ensuring single-point-of-coordination for live classroom chat, voice call signaling, and collaborative docs.',
      details: [
        'Embedded relational storage state within each distributed real-time actor',
        'Direct real-time WebSocket connection multiplexing for collaborative apps',
        'Deterministic call ringing states and ephemeral signaling protocol'
      ],
      tag: 'State & Real-time',
      metric: 'Sub-12ms Sync'
    },
    sso: {
      title: 'Nasven Unified Single Sign-On (SSO)',
      subtitle: 'Centralized Cryptographic Identity Token Gate',
      description: 'Single cryptographic identity fabric securing every Nasven service, offering passwordless Email OTP verification and enterprise OAuth.',
      details: [
        'Ed25519 cryptographic tokens verified directly at the edge without database roundtrips',
        'Hybrid authentication: Enterprise Social OAuth and custom Edge OTP verification',
        'Granular role-based access control (RBAC) across educational, social, and cloud platforms'
      ],
      tag: 'Security & Auth',
      metric: 'Hardware-grade Auth'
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
              Engineered with extreme discipline to maintain 99.999% uptime, zero cold starts, and seamless real-time synchronization.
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
                <div className="px-3 py-1.5 rounded-lg bg-cyan-950/60 border border-cyan-500/40 text-xs font-mono text-cyan-300">
                  {current.metric}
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
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  Deployed across Production and Preview Edge clusters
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
