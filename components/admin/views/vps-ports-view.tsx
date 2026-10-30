'use client';

import React, { useState } from 'react';
import {
  Server,
  Network,
  Copy,
  Check,
  ShieldCheck,
  Cpu,
  Layers,
  Terminal,
  ExternalLink,
} from 'lucide-react';
import { SOVEREIGN_VPS_PORT_TOPOLOGY, VpsServiceConfig } from '@/lib/vps-topology';

export function VpsPortsView() {
  const [filter, setFilter] = useState<string>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filtered = SOVEREIGN_VPS_PORT_TOPOLOGY.filter((svc) => {
    if (filter === 'all') return true;
    return svc.category === filter;
  });

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-amber-500/10 via-slate-900 to-slate-900 border border-amber-500/20 rounded-2xl p-6">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider bg-amber-500/20 text-amber-300 rounded border border-amber-500/30">
                Sovereign Architecture
              </span>
              <span className="px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider bg-emerald-500/20 text-emerald-300 rounded border border-emerald-500/30">
                VPS Isolated Multi-Port Matrix
              </span>
            </div>
            <h2 className="text-xl font-bold text-slate-100 font-serif">
              VPS Services & Production Port Allocation
            </h2>
            <p className="text-xs text-slate-400 mt-1 max-w-2xl">
              Each module runs on a dedicated internal loopback port on 127.0.0.1, reverse-proxied by Caddy v2 with Cloudflare Origin SSL certificates.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-[10px] text-slate-400 font-mono">REVERSE PROXY</p>
              <p className="text-sm font-semibold text-amber-400 font-mono">Caddy v2 (80 / 443)</p>
            </div>
          </div>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-[#0b101f] border border-slate-800/80 rounded-xl p-4">
          <div className="flex items-center gap-2 text-slate-400 text-xs mb-1">
            <Layers className="w-4 h-4 text-amber-400" />
            <span>Monorepo Projects</span>
          </div>
          <p className="text-2xl font-bold font-mono text-slate-100">{SOVEREIGN_VPS_PORT_TOPOLOGY.length}</p>
          <p className="text-[10px] text-slate-400 mt-1">Multi-Port Isolation</p>
        </div>
        <div className="bg-[#0b101f] border border-slate-800/80 rounded-xl p-4">
          <div className="flex items-center gap-2 text-slate-400 text-xs mb-1">
            <Server className="w-4 h-4 text-emerald-400" />
            <span>Frontend Domain Apps</span>
          </div>
          <p className="text-2xl font-bold font-mono text-emerald-400">
            {SOVEREIGN_VPS_PORT_TOPOLOGY.filter((s) => s.category === 'frontend').length}
          </p>
          <p className="text-[10px] text-slate-400 mt-1">Dedicated ports (3100-3104)</p>
        </div>
        <div className="bg-[#0b101f] border border-slate-800/80 rounded-xl p-4">
          <div className="flex items-center gap-2 text-slate-400 text-xs mb-1">
            <Cpu className="w-4 h-4 text-sky-400" />
            <span>Core Engines & Workers</span>
          </div>
          <p className="text-2xl font-bold font-mono text-sky-400">3</p>
          <p className="text-[10px] text-slate-400 mt-1">Node API (3000), Python (8000), DB (5432)</p>
        </div>
        <div className="bg-[#0b101f] border border-slate-800/80 rounded-xl p-4">
          <div className="flex items-center gap-2 text-slate-400 text-xs mb-1">
            <ShieldCheck className="w-4 h-4 text-amber-400" />
            <span>Security Model</span>
          </div>
          <p className="text-base font-bold font-mono text-amber-300">Zero Cloud Lock-in</p>
          <p className="text-[10px] text-slate-400 mt-1">100% Self-Hosted on Linux VPS</p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
        {[
          { id: 'all', label: 'All Services (12)' },
          { id: 'frontend', label: 'Frontend Apps' },
          { id: 'backend', label: 'Backend API' },
          { id: 'worker', label: 'Python Worker' },
          { id: 'media', label: 'WebRTC & Media' },
          { id: 'database', label: 'PostgreSQL DB' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setFilter(tab.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
              filter === tab.id
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900 border border-transparent'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Services Table */}
      <div className="bg-[#0b101f] border border-slate-800/80 rounded-xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#070b16] text-slate-400 font-mono uppercase text-[10px] border-b border-slate-800">
              <tr>
                <th className="py-3 px-4">Service & Directory</th>
                <th className="py-3 px-4">Internal Port</th>
                <th className="py-3 px-4">Public Domain / Routing</th>
                <th className="py-3 px-4">Runtime</th>
                <th className="py-3 px-4">Process Name</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-sans">
              {filtered.map((svc) => (
                <tr key={svc.id} className="hover:bg-slate-900/50 transition">
                  <td className="py-3 px-4">
                    <p className="font-semibold text-slate-200">{svc.name}</p>
                    <p className="text-[11px] text-slate-400 font-mono">{svc.directory}</p>
                  </td>
                  <td className="py-3 px-4">
                    <span className="px-2 py-0.5 rounded font-mono font-bold text-xs bg-amber-500/10 text-amber-300 border border-amber-500/20">
                      :{svc.port}
                    </span>
                    <span className="ml-1.5 text-[10px] text-slate-400 font-mono">({svc.protocol})</span>
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-300 text-xs">
                    <div className="flex items-center gap-1.5">
                      <Network className="w-3.5 h-3.5 text-sky-400" />
                      <span>{svc.subdomain}</span>
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-400 text-[11px]">{svc.runtime}</td>
                  <td className="py-3 px-4 font-mono text-slate-300 text-[11px]">{svc.pm2ProcessName || '-'}</td>
                  <td className="py-3 px-4 text-right">
                    <button
                      onClick={() =>
                        handleCopy(`PORT=${svc.port} pm2 restart ${svc.pm2ProcessName || svc.id}`, svc.id)
                      }
                      title="Copy PM2 Restart Command"
                      className="px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-amber-300 transition text-[11px] font-mono inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedId === svc.id ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-400" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Terminal className="w-3 h-3 text-slate-400" />
                          <span>Command</span>
                        </>
                      )}
                    </button>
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
