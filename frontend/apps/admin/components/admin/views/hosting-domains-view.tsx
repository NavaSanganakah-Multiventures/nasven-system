'use client';

import React, { useState } from 'react';
import {
  Globe,
  Plus,
  Upload,
  Play,
  FileCode,
  Trash2,
  ShieldCheck,
  KeyRound,
  X,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { HostingDomain, HostingStatusData } from '@/lib/admin-api';

interface HostingDomainsViewProps {
  domains: HostingDomain[];
  hostingStatus: HostingStatusData | null;
  onAddDomain: (data: { domain: string; targetPort: number; notes?: string }) => Promise<boolean>;
  onToggleDomain: (id: string, isEnabled: boolean) => Promise<boolean>;
  onDeleteDomain: (id: string) => Promise<void>;
  onUploadCert: (id: string, certPem: string, keyPem: string) => Promise<{ ok: boolean; message: string }>;
  onApply: () => Promise<{ ok: boolean; message: string }>;
  onPreview: () => Promise<string | null>;
}

export function HostingDomainsView({
  domains,
  hostingStatus,
  onAddDomain,
  onToggleDomain,
  onDeleteDomain,
  onUploadCert,
  onApply,
  onPreview,
}: HostingDomainsViewProps) {
  const [domain, setDomain] = useState('');
  const [port, setPort] = useState('3105');
  const [notes, setNotes] = useState('');
  const [adding, setAdding] = useState(false);
  const [applying, setApplying] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [certFor, setCertFor] = useState<HostingDomain | null>(null);
  const [certPem, setCertPem] = useState('');
  const [keyPem, setKeyPem] = useState('');
  const [preview, setPreview] = useState<string | null>(null);

  const flash = (ok: boolean, text: string) => setMessage({ ok, text });

  const handleAdd = async () => {
    setAdding(true);
    const ok = await onAddDomain({ domain, targetPort: Number(port), notes });
    setAdding(false);
    if (ok) {
      setDomain('');
      setNotes('');
      flash(true, `डोमेन ${domain} जोड़ा गया — certificate upload करके Apply दबाएँ।`);
    } else {
      flash(false, 'डोमेन जोड़ने में त्रुटि (duplicate या invalid)।');
    }
  };

  const handleUploadCert = async () => {
    if (!certFor) return;
    setBusy(`cert:${certFor.id}`);
    const res = await onUploadCert(certFor.id, certPem, keyPem);
    setBusy(null);
    flash(res.ok, res.message);
    if (res.ok) {
      setCertFor(null);
      setCertPem('');
      setKeyPem('');
    }
  };

  const handleApply = async () => {
    setApplying(true);
    const res = await onApply();
    setApplying(false);
    flash(res.ok, res.message);
  };

  const handlePreview = async () => {
    const caddyfile = await onPreview();
    if (caddyfile) setPreview(caddyfile);
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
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
              onClick={handlePreview}
              className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-amber-300 text-xs font-mono inline-flex items-center gap-1.5 cursor-pointer transition"
            >
              <FileCode className="w-3.5 h-3.5" /> Caddyfile देखें
            </button>
            <button
              onClick={handleApply}
              disabled={applying}
              className="px-4 py-2 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 text-xs font-bold font-mono inline-flex items-center gap-1.5 cursor-pointer transition disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5" /> {applying ? 'Applying…' : 'Apply Caddy'}
            </button>
          </div>
        </div>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Metric icon={<Globe className="w-4 h-4 text-emerald-400" />} label="Registered Domains" value={domains.length} />
        <Metric
          icon={<ShieldCheck className="w-4 h-4 text-amber-400" />}
          label="Enabled / Active"
          value={domains.filter((d) => d.is_enabled).length}
        />
        <Metric
          icon={<KeyRound className="w-4 h-4 text-sky-400" />}
          label="With Certificates"
          value={domains.filter((d) => d.hasCertificate).length}
        />
        <Metric
          icon={<AlertTriangle className="w-4 h-4 text-rose-400" />}
          label="Caddy Helper"
          value={hostingStatus?.helperInstalled ? 'Installed' : 'Missing'}
          small
        />
      </div>

      {message && (
        <div
          className={`px-4 py-3 rounded-xl border text-xs flex items-start gap-2 ${
            message.ok
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
          }`}
        >
          {message.ok ? <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" /> : <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />}
          <span>{message.text}</span>
        </div>
      )}

      {/* Add Domain */}
      <div className="bg-[#0b101f] border border-slate-800/80 rounded-xl p-4 flex flex-wrap items-end gap-3">
        <div className="flex-1 min-w-[220px]">
          <label className="text-[10px] font-mono uppercase text-slate-400">Domain</label>
          <input
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            placeholder="app.nasven.com"
            className="mt-1 w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 font-mono focus:border-amber-500 outline-none"
          />
        </div>
        <div className="w-28">
          <label className="text-[10px] font-mono uppercase text-slate-400">Internal Port</label>
          <input
            value={port}
            onChange={(e) => setPort(e.target.value)}
            placeholder="3105"
            className="mt-1 w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 font-mono focus:border-amber-500 outline-none"
          />
        </div>
        <div className="flex-1 min-w-[160px]">
          <label className="text-[10px] font-mono uppercase text-slate-400">Notes</label>
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="मेरा नया ऐप"
            className="mt-1 w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 focus:border-amber-500 outline-none"
          />
        </div>
        <button
          onClick={handleAdd}
          disabled={adding}
          className="px-4 py-2 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 text-xs font-bold font-mono inline-flex items-center gap-1.5 cursor-pointer transition disabled:opacity-50"
        >
          <Plus className="w-3.5 h-3.5" /> {adding ? 'जोड़ रहे…' : 'Domain जोड़ें'}
        </button>
      </div>

      {/* Domains Table */}
      <div className="bg-[#0b101f] border border-slate-800/80 rounded-xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#070b16] text-slate-400 font-mono uppercase text-[10px] border-b border-slate-800">
              <tr>
                <th className="py-3 px-4">Domain</th>
                <th className="py-3 px-4">Internal Port</th>
                <th className="py-3 px-4">Certificate</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-sans">
              {domains.map((d) => (
                <tr key={d.id} className="hover:bg-slate-900/50 transition">
                  <td className="py-3 px-4">
                    <p className="font-semibold text-slate-200">{d.domain}</p>
                    <p className="text-[11px] text-slate-500">{d.notes || '—'}</p>
                  </td>
                  <td className="py-3 px-4">
                    <span className="px-2 py-0.5 rounded font-mono font-bold text-xs bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                      :{d.target_port}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    {d.hasCertificate ? (
                      <span className="inline-flex items-center gap-1 text-emerald-300 font-mono text-[11px]">
                        <KeyRound className="w-3.5 h-3.5" /> Origin CA ✓
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-amber-400 font-mono text-[11px]">
                        <AlertTriangle className="w-3.5 h-3.5" /> आवश्यक
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <button
                      onClick={() => onToggleDomain(d.id, !d.is_enabled)}
                      className={`px-2.5 py-1 rounded border text-[11px] font-mono cursor-pointer transition ${
                        d.is_enabled
                          ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                          : 'bg-slate-900 text-slate-500 border-slate-700'
                      }`}
                    >
                      {d.is_enabled ? 'ENABLED' : 'DISABLED'}
                    </button>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex gap-1.5">
                      <button
                        onClick={() => setCertFor(d)}
                        title="Upload Origin CA certificate"
                        className="px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-sky-300 transition cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onDeleteDomain(d.id)}
                        title="Delete domain"
                        className="px-2.5 py-1 rounded bg-slate-900 hover:bg-rose-500/10 border border-slate-700 text-slate-300 hover:text-rose-300 transition cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {domains.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    कोई डोमेन नहीं — ऊपर पहला डोमेन जोड़ें।
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Certificate Upload Modal */}
      {certFor && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-[#0b101f] border border-slate-700 rounded-2xl w-full max-w-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-100 font-serif">
                  Origin CA Certificate — {certFor.domain}
                </h3>
                <p className="text-[11px] text-slate-400">
                  Cloudflare → SSL/TLS → Origin Server → Create Certificate से PEM paste करें
                </p>
              </div>
              <button onClick={() => setCertFor(null)} className="text-slate-400 hover:text-slate-200 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="text-[10px] font-mono uppercase text-slate-400">Certificate (BEGIN CERTIFICATE)</label>
              <textarea
                value={certPem}
                onChange={(e) => setCertPem(e.target.value)}
                rows={6}
                className="mt-1 w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-[11px] text-slate-200 font-mono focus:border-amber-500 outline-none"
                placeholder="-----BEGIN CERTIFICATE-----"
              />
            </div>
            <div>
              <label className="text-[10px] font-mono uppercase text-slate-400">Private Key (BEGIN PRIVATE KEY)</label>
              <textarea
                value={keyPem}
                onChange={(e) => setKeyPem(e.target.value)}
                rows={6}
                className="mt-1 w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-[11px] text-slate-200 font-mono focus:border-amber-500 outline-none"
                placeholder="-----BEGIN PRIVATE KEY-----"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setCertFor(null)}
                className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-400 text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleUploadCert}
                disabled={busy === `cert:${certFor.id}`}
                className="px-4 py-2 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/40 text-sky-300 text-xs font-bold font-mono inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Upload className="w-3.5 h-3.5" /> Validate & Stage
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Caddyfile Preview Modal */}
      {preview !== null && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-[#070b16] border border-slate-700 rounded-2xl w-full max-w-3xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-100 font-serif">Generated Caddyfile (Preview)</h3>
              <button onClick={() => setPreview(null)} className="text-slate-400 hover:text-slate-200 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <pre className="bg-black/50 border border-slate-800 rounded-xl p-4 text-[11px] text-emerald-300 font-mono overflow-auto max-h-[60vh] whitespace-pre-wrap">
              {preview}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}

function Metric({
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