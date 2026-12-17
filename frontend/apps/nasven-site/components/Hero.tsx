'use client';

import React from 'react';
import { motion } from 'motion/react';
import { ClaimLabel } from './ClaimLabel';
import { 
  ArrowRight, 
  Sparkles, 
  Cpu, 
  Activity, 
  Zap, 
  Server, 
  Globe, 
  ShieldCheck, 
  Terminal,
  Layers,
  ChevronDown
} from 'lucide-react';

interface HeroProps {
  onOpenVision: () => void;
  onExploreEcosystem: () => void;
}

export function Hero({ onOpenVision }: HeroProps) {
  // Rule 06 / Ranneeti report §4: no simulated telemetry on a public page.
  // Every entry below is a static, checkable fact and carries a LIVE/BETA/ROADMAP label.
  const edgeLocations = [
    { city: 'www.nasven.com', region: 'Cloudflare Workers', status: 'Frontend (Static)' },
    { city: 'api.nasven.com', region: 'Cloudflare Tunnel', status: 'Core API (Docker + VPS)' }
  ];

  return (
    <section 
      id="hero-section"
      className="relative min-h-[92vh] pt-32 pb-20 flex items-center justify-center overflow-hidden bg-radial-gradient"
    >
      {/* Background Grid Pattern & Ambient Gradients */}
      <div className="absolute inset-0 bg-grid-pattern opacity-60 pointer-events-none" />
      <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[700px] sm:w-[900px] h-[450px] bg-gradient-to-b from-cyan-500/15 via-blue-600/10 to-transparent blur-[120px] rounded-full pointer-events-none" />
      <div className="absolute top-1/3 -right-20 w-[400px] h-[400px] bg-purple-600/10 blur-[130px] rounded-full pointer-events-none" />
      <div className="absolute bottom-10 -left-20 w-[450px] h-[350px] bg-sky-500/10 blur-[120px] rounded-full pointer-events-none" />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 z-10 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
          
          {/* Left / Main Text Column (7 cols) */}
          <div className="lg:col-span-7 text-center lg:text-left">
            
            {/* Enterprise Lineage / Registered Entity Pill */}
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-1 max-w-full px-3.5 py-1.5 rounded-full border border-cyan-500/30 bg-cyan-950/30 backdrop-blur-md mb-6 shadow-sm shadow-cyan-900/40 text-center"
            >
              <span className="w-2 h-2 shrink-0 rounded-full bg-cyan-400 animate-ping" />
              <span className="text-xs sm:text-sm font-medium text-cyan-200">
                AI-Native Deep-Tech & IKS Product Startup
              </span>
              <span className="hidden sm:inline text-slate-500 text-xs">•</span>
              <span className="text-xs text-slate-300 font-medium">
                Unit of: <span className="font-semibold text-cyan-300 sm:whitespace-nowrap">NavaSanganakah Multiventures (OPC) Private Limited</span>
              </span>
            </motion.div>

            {/* Main Headline */}
            <motion.h1
              id="hero-headline"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.1 }}
              className="text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight text-foreground leading-[1.12]"
            >
              Deterministic Vedic Computation Meets{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-sky-300 to-indigo-400">
                Modern Generative AI
              </span>
            </motion.h1>

            {/* Subheadline */}
            <motion.p
              id="hero-subheadline"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="mt-6 text-base sm:text-lg md:text-xl text-slate-300 max-w-2xl mx-auto lg:mx-0 leading-relaxed font-normal"
            >
              Nasven builds sovereign computational infrastructure for Indian Knowledge Systems — ephemeris
              engines, Paninian parsers and multilingual AI interfaces that never invent numbers:
              deterministic mathematics first, language second.
            </motion.p>

            {/* CTA Action Buttons */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.3 }}
              className="mt-8 sm:mt-10 flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-4"
            >
              <a
                id="hero-primary-cta"
                href="https://astrology.nasven.com"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto px-7 py-3.5 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-600 to-indigo-600 text-foreground font-semibold text-sm sm:text-base shadow-xl shadow-cyan-500/25 hover:shadow-cyan-400/40 hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-2 group cursor-pointer"
              >
                <span>Launch Nasven Jyotish</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </a>

              <button
                id="hero-secondary-cta"
                type="button"
                onClick={onOpenVision}
                className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-slate-900/80 hover:bg-slate-850 text-slate-200 hover:text-foreground font-medium text-sm sm:text-base border border-slate-700/80 hover:border-cyan-500/40 transition-all flex items-center justify-center gap-2 group cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-cyan-400 group-hover:rotate-12 transition-transform" />
                <span>Read our Vision</span>
              </button>
            </motion.div>

            {/* High-Level Enterprise Stats Row */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.8, delay: 0.4 }}
              className="mt-12 pt-8 border-t border-slate-800/80 grid grid-cols-3 gap-4 text-left max-w-lg mx-auto lg:mx-0"
            >
              <div id="stat-latency">
                <div className="flex items-center gap-1.5 text-xs font-mono text-cyan-400">
                  <Zap className="w-3.5 h-3.5 text-cyan-400" />
                  <span>HOSTING</span>
                </div>
                <div className="mt-1 text-xl sm:text-2xl font-bold text-foreground tracking-tight">
                  Own VPS
                </div>
                <div className="mt-1 text-[11px] text-slate-400">Workers frontend · Docker VPS (API) · India</div>
                <ClaimLabel status="LIVE" className="mt-1.5" />
              </div>

              <div id="stat-nodes">
                <div className="flex items-center gap-1.5 text-xs font-mono text-blue-400">
                  <Globe className="w-3.5 h-3.5 text-blue-400" />
                  <span>PLATFORMS</span>
                </div>
                <div className="mt-1 text-xl sm:text-2xl font-bold text-foreground tracking-tight">
                  4
                </div>
                <div className="mt-1 text-[11px] text-slate-400">Live platforms</div>
                <ClaimLabel status="LIVE" className="mt-1.5" />
              </div>

              <div id="stat-availability">
                <div className="flex items-center gap-1.5 text-xs font-mono text-emerald-400">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  <span>UPTIME</span>
                </div>
                <div className="mt-1 text-xl sm:text-2xl font-bold text-foreground tracking-tight">
                  Not measured
                </div>
                <div className="mt-1 text-[11px] text-slate-400">Public status page planned</div>
                <ClaimLabel status="ROADMAP" className="mt-1.5" />
              </div>
            </motion.div>

          </div>

          {/* Right / Interactive Enterprise Computing Console (5 cols) */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.7, delay: 0.2 }}
            className="lg:col-span-5"
          >
            <div 
              id="nasven-edge-console"
              className="relative rounded-2xl bg-gradient-to-b from-slate-900/90 to-surface-2/95 border border-slate-800 p-5 sm:p-6 backdrop-blur-xl shadow-2xl shadow-cyan-950/40"
            >
              {/* Header Bar */}
              <div className="flex items-center justify-between pb-4 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <div className="flex gap-1.5">
                    <span className="w-3 h-3 rounded-full bg-rose-500/80 inline-block" />
                    <span className="w-3 h-3 rounded-full bg-amber-500/80 inline-block" />
                    <span className="w-3 h-3 rounded-full bg-emerald-500/80 inline-block" />
                  </div>
                  <span className="text-xs font-mono text-slate-400 ml-2">reference-architecture v2.8</span>
                </div>
                <div className="flex items-center gap-1.5 text-xs font-mono text-slate-300 bg-slate-500/10 px-2 py-0.5 rounded border border-slate-500/30">
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                  <span>ILLUSTRATIVE</span>
                </div>
              </div>

              {/* Edge Topology Visualizer */}
              <div className="py-4">
                <div className="text-xs font-mono text-slate-400 uppercase tracking-wider mb-2 flex items-center justify-between">
                  <span>Routing Topology</span>
                  <span className="text-cyan-400">API via Cloudflare Tunnel · Frontend via Workers</span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {edgeLocations.map((loc, idx) => (
                    <div 
                      key={loc.city}
                      className={`p-3 rounded-xl border transition-all duration-300 ${
                        idx === 0
                          ? 'border-emerald-500/60 bg-emerald-950/20 shadow-md shadow-emerald-500/10'
                          : 'border-slate-800/80 bg-slate-900/50'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-foreground">{loc.city}</span>
                        <span className="text-[10px] font-mono text-cyan-300">{loc.region}</span>
                      </div>
                      <div className="mt-2 flex items-center gap-1 text-[11px] text-slate-400">
                        <span className={`w-1.5 h-1.5 rounded-full ${idx === 0 ? 'bg-emerald-400' : 'bg-cyan-400'}`} />
                        {loc.status}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Central Hub Service Matrix */}
              <div className="pt-3 border-t border-slate-800">
                <div className="text-xs font-mono text-slate-400 mb-2.5">Core Protocols — underlying technology</div>
                <div className="space-y-2 text-xs font-mono">
                  <div className="flex items-center justify-between p-2 rounded-lg bg-slate-950/60 border border-slate-800/60">
                    <span className="text-slate-300 flex items-center gap-2">
                      <Terminal className="w-3.5 h-3.5 text-cyan-400" />
                      <span>Sanskrit Computational AST</span>
                    </span>
                    <span className="text-slate-400 font-semibold text-[11px]">AST</span>
                  </div>
                  <div className="flex items-center justify-between p-2 rounded-lg bg-slate-950/60 border border-slate-800/60">
                    <span className="text-slate-300 flex items-center gap-2">
                      <Server className="w-3.5 h-3.5 text-blue-400" />
                      <span>Distributed Relational Engine</span>
                    </span>
                    <span className="text-slate-400 font-semibold text-[11px]">POSTGRESQL</span>
                  </div>
                  <div className="flex items-center justify-between p-2 rounded-lg bg-slate-950/60 border border-slate-800/60">
                    <span className="text-slate-300 flex items-center gap-2">
                      <Activity className="w-3.5 h-3.5 text-indigo-400" />
                      <span>Real-Time Signaling & Media Engine</span>
                    </span>
                    <span className="text-slate-400 font-semibold text-[11px]">WEBRTC</span>
                  </div>
                </div>
              </div>

              {/* Legal Attribution Stamp inside console */}
              <div className="mt-4 pt-3 border-t border-slate-800/60 flex items-center justify-between text-[11px]">
                <span className="text-slate-400">Enterprise Registry</span>
                <span className="sm:whitespace-nowrap font-semibold text-cyan-300">NavaSanganakah Multiventures (OPC) Private Limited</span>
              </div>

            </div>
          </motion.div>

        </div>
      </div>
    </section>
  );
}
