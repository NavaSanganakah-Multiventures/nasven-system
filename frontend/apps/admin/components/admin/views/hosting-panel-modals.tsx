'use client';

import { X, Upload } from 'lucide-react';
import { HostingDomain } from '@/lib/admin-api';

interface CertModalProps {
  domain: HostingDomain;
  certPem: string;
  keyPem: string;
  busy: boolean;
  onCertPem: (v: string) => void;
  onKeyPem: (v: string) => void;
  onUpload: () => void;
  onClose: () => void;
}

/**
 * Origin CA certificate upload modal (Cloudflare PEM paste + validate).
 */
export function HostingCertModal({
  domain,
  certPem,
  keyPem,
  busy,
  onCertPem,
  onKeyPem,
  onUpload,
  onClose,
}: CertModalProps) {
  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
      <div className="bg-surface border border-line-strong rounded-2xl w-full max-w-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-foreground font-serif">
              Origin CA Certificate — {domain.domain}
            </h3>
            <p className="text-[11px] text-muted">
              Cloudflare → SSL/TLS → Origin Server → Create Certificate से PEM paste करें
            </p>
          </div>
          <button onClick={onClose} className="text-muted hover:text-foreground cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div>
          <label className="text-[10px] font-mono uppercase text-muted">Certificate (BEGIN CERTIFICATE)</label>
          <textarea
            value={certPem}
            onChange={(e) => onCertPem(e.target.value)}
            rows={6}
            className="mt-1 w-full bg-surface border border-line-strong rounded-lg px-3 py-2 text-[11px] text-foreground font-mono focus:border-amber-500 outline-none"
            placeholder="-----BEGIN CERTIFICATE-----"
          />
        </div>
        <div>
          <label className="text-[10px] font-mono uppercase text-muted">Private Key (BEGIN PRIVATE KEY)</label>
          <textarea
            value={keyPem}
            onChange={(e) => onKeyPem(e.target.value)}
            rows={6}
            className="mt-1 w-full bg-surface border border-line-strong rounded-lg px-3 py-2 text-[11px] text-foreground font-mono focus:border-amber-500 outline-none"
            placeholder="-----BEGIN PRIVATE KEY-----"
          />
        </div>
        <div className="flex justify-end gap-2">
          <button
            onClick={onClose}
            className="px-3 py-2 rounded-lg bg-surface border border-line-strong text-muted text-xs cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={onUpload}
            disabled={busy}
            className="px-4 py-2 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/40 text-sky-300 text-xs font-bold font-mono inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Upload className="w-3.5 h-3.5" /> Validate & Stage
          </button>
        </div>
      </div>
    </div>
  );
}

interface CaddyPreviewModalProps {
  caddyfile: string;
  onClose: () => void;
}

/**
 * Generated Caddyfile preview modal.
 */
export function CaddyPreviewModal({ caddyfile, onClose }: CaddyPreviewModalProps) {
  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
      <div className="bg-surface-2 border border-line-strong rounded-2xl w-full max-w-3xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-foreground font-serif">Generated Caddyfile (Preview)</h3>
          <button onClick={onClose} className="text-muted hover:text-foreground cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        <pre className="bg-black/50 border border-line rounded-xl p-4 text-[11px] text-emerald-300 font-mono overflow-auto max-h-[60vh] whitespace-pre-wrap">
          {caddyfile}
        </pre>
      </div>
    </div>
  );
}