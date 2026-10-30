'use client';

import React from 'react';
import { Play, FileCode, Plus, Globe, ShieldCheck, KeyRound, AlertTriangle } from 'lucide-react';
import { HostingStatusData } from '@/lib/admin-api';

interface BannerProps {
  onPreview: () => void;
  onApply: () => void;
  applying: boolean;
}

/** Panel header banner with preview/apply actions. */
export function HostingBanner({ onPreview, onApply, applying }: BannerProps) {
  return (
    <div className="bg-gradient-to-r from-emerald-500/10 via-slate-900 to-slate-900 border border-emerald-500/20 rounded-2xl p-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider bg-emerald-500/20 text-emerald-300 rounded border border-emerald-500/30">
              Sovereign Hosting Panel
            </span>
            <span className="px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider bg-amber-500/20 text-amber-300 rounded border border-amber-500/30">
              Caddy + Cloudflare Origin CA
            </span>
          </div>
          <h2 className="text-xl font-bold text-slate-100 font-serif">Hosting & Dynamic Domains</h2>
          <p className="text-xs text-slate-400 mt-1 max-w-2xl">
            Domain जोड़िए → Origin CA certificate upload कीजिए → Apply दबाइए — Caddy reverse proxy अपने आप sync हो जाता है।
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={onPreview}
            className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-amber-300 text-xs font-mono inline-flex items-center gap-1.5 cursor-pointer transition"
          >
            <FileCode className="w-3.5 h-3.5" /> Caddyfile देखें
          </button>
          <button
            onClick={onApply}
            disabled={applying}
            className="px-4 py-2 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 text-xs font-bold font-mono inline-flex items-center gap-1.5 cursor-pointer transition disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5" /> {applying ? 'Applying…' : 'Apply Caddy'}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Small status metric card. */
export function Metric({
  icon,
  label,
  value,
  small,
}: {
  icon: React.ReactNode;
  label: string;
  value: number | string;
  small?: boolean;
}) {
  return (
    <div className="bg-[#0b101f] border border-slate-800/80 rounded-xl p-4">
      <div className="flex items-center gap-2 text-slate-400 text-xs mb-1">
        {icon}
        <span>{label}</span>
      </div>
      <p className={`${small ? 'text-sm' : 'text-2xl'} font-bold font-mono text-slate-100`}>{value}</p>
    </div>
  );
}

interface AddDomainFormProps {
  domain: string;
  port: string;
  notes: string;
  redirect: string;
  adding: boolean;
  onDomain: (v: string) => void;
  onPort: (v: string) => void;
  onNotes: (v: string) => void;
  onRedirect: (v: string) => void;
  onAdd: () => void;
}

/** Inline add-domain form (optional redirect target). */
export function AddDomainForm({ domain, port, notes, redirect, adding, onDomain, onPort, onNotes, onRedirect, onAdd }: AddDomainFormProps) {
  return (
    <div className="bg-[#0b101f] border border-slate-800/80 rounded-xl p-4 flex flex-wrap items-end gap-3">
      <div className="flex-1 min-w-[220px]">
        <label className="text-[10px] font-mono uppercase text-slate-400">Domain</label>
        <input
          value={domain}
          onChange={(e) => onDomain(e.target.value)}
          placeholder="app.nasven.com"
          className="mt-1 w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 font-mono focus:border-amber-500 outline-none"
        />
      </div>
      <div className="w-28">
        <label className="text-[10px] font-mono uppercase text-slate-400">Internal Port</label>
        <input
          value={port}
          onChange={(e) => onPort(e.target.value)}
          placeholder="3105"
          className="mt-1 w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 font-mono focus:border-amber-500 outline-none"
        />
      </div>
      <div className="flex-1 min-w-[160px]">
        <label className="text-[10px] font-mono uppercase text-slate-400">Notes</label>
        <input
          value={notes}
          onChange={(e) => onNotes(e.target.value)}
          placeholder="मेरा नया ऐप"
          className="mt-1 w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 focus:border-amber-500 outline-none"
        />
      </div>
      <div className="flex-1 min-w-[160px]">
        <label className="text-[10px] font-mono uppercase text-slate-400">Redirect to (optional)</label>
        <input
          value={redirect}
          onChange={(e) => onRedirect(e.target.value)}
          placeholder="www.nasven.com"
          className="mt-1 w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 font-mono focus:border-amber-500 outline-none"
        />
      </div>
      <button
        onClick={onAdd}
        disabled={adding}
        className="px-4 py-2 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 text-xs font-bold font-mono inline-flex items-center gap-1.5 cursor-pointer transition disabled:opacity-50"
      >
        <Plus className="w-3.5 h-3.5" /> {adding ? 'जोड़ रहे…' : 'Domain जोड़ें'}
      </button>
    </div>
  );
}

/** Shared metric icons helper. */
export function HostingMetrics({ hostingStatus, domains }: { hostingStatus: HostingStatusData | null; domains: any[] }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      <Metric icon={<Globe className="w-4 h-4 text-emerald-400" />} label="Registered Domains" value={domains.length} />
      <Metric
        icon={<ShieldCheck className="w-4 h-4 text-amber-400" />}
        label="Enabled / Active"
        value={domains.filter((d: any) => d.is_enabled).length}
      />
      <Metric
        icon={<KeyRound className="w-4 h-4 text-sky-400" />}
        label="With Certificates"
        value={domains.filter((d: any) => d.hasCertificate).length}
      />
      <Metric
        icon={<AlertTriangle className="w-4 h-4 text-rose-400" />}
        label="Caddy Helper"
        value={hostingStatus?.helperInstalled ? 'Installed' : 'Missing'}
        small
      />
    </div>
  );
}