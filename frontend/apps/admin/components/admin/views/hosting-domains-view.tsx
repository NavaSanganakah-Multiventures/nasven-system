'use client';

import React, { useState } from 'react';
import { Upload, Trash2, KeyRound, CheckCircle2, AlertTriangle } from 'lucide-react';
import { HostingDomain, HostingStatusData } from '@/lib/admin-api';
import { HostingCertModal, CaddyPreviewModal } from './hosting-panel-modals';
import { HostingBanner, HostingMetrics, AddDomainForm } from './hosting-panel-parts';

interface HostingDomainsViewProps {
  domains: HostingDomain[];
  hostingStatus: HostingStatusData | null;
  onAddDomain: (data: { domain: string; targetPort: number; notes?: string; redirectTo?: string }) => Promise<boolean>;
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
  const [redirect, setRedirect] = useState('');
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
    const ok = await onAddDomain({ domain, targetPort: Number(port), notes, redirectTo: redirect || undefined });
    setAdding(false);
    if (ok) {
      setDomain('');
      setNotes('');
      setRedirect('');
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
      <HostingBanner onPreview={handlePreview} onApply={handleApply} applying={applying} />
      <HostingMetrics hostingStatus={hostingStatus} domains={domains} />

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

      <AddDomainForm
        domain={domain}
        port={port}
        notes={notes}
        redirect={redirect}
        adding={adding}
        onDomain={setDomain}
        onPort={setPort}
        onNotes={setNotes}
        onRedirect={setRedirect}
        onAdd={handleAdd}
      />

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
                    {d.redirect_to && (
                      <span className="mt-1 inline-block px-2 py-0.5 rounded bg-sky-500/10 border border-sky-500/30 text-sky-300 font-mono text-[10px]">
                        → {d.redirect_to}
                      </span>
                    )}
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

      {certFor && (
        <HostingCertModal
          domain={certFor}
          certPem={certPem}
          keyPem={keyPem}
          busy={busy === `cert:${certFor.id}`}
          onCertPem={setCertPem}
          onKeyPem={setKeyPem}
          onUpload={handleUploadCert}
          onClose={() => setCertFor(null)}
        />
      )}
      {preview !== null && <CaddyPreviewModal caddyfile={preview} onClose={() => setPreview(null)} />}
    </div>
  );
}