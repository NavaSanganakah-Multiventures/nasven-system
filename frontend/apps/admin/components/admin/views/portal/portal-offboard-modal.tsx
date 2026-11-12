'use client';

import React, { useState } from 'react';
import { AlertTriangle, Flame, ShieldAlert, Loader2 } from 'lucide-react';

interface OffboardModalProps {
  orgName: string;
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (confirmation: string) => Promise<{ ok: boolean; error?: string; data?: any }>;
}

export function PortalOffboardModal({
  orgName,
  isOpen,
  onClose,
  onConfirm,
}: OffboardModalProps) {
  const [confirmText, setConfirmText] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleExecute = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await onConfirm(confirmText);
      if (!res.ok) {
        setError(res.error || 'Offboarding failed');
      } else {
        setResult(res.data);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-rose-500/40 rounded-2xl w-full max-w-lg p-6 shadow-2xl shadow-rose-950/40">
        <div className="flex items-center gap-3 pb-3 border-b border-rose-500/20 text-rose-400">
          <div className="w-9 h-9 rounded-xl bg-rose-500/10 flex items-center justify-center border border-rose-500/30">
            <Flame className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-100 font-serif">
              Cryptographic Shredding & Client Teardown
            </h4>
            <p className="text-[11px] font-mono text-rose-400">Rule 16 §4 — Human Only (Director Cockpit)</p>
          </div>
        </div>

        {result ? (
          <div className="mt-4 space-y-3">
            <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-xs text-emerald-300">
              <p className="font-semibold">Client successfully offboarded!</p>
              <p className="mt-1 font-mono text-[11px]">
                Shredded connections: {result.shreddedConnectionsCount} | Revoked projects: {result.revokedProjectsCount}
              </p>
            </div>
            <div className="flex justify-end pt-2">
              <button
                onClick={onClose}
                className="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200"
              >
                Close
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl text-xs text-rose-300 space-y-1.5">
              <div className="flex items-center gap-2 font-semibold">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>IRREVERSIBLE ACTION</span>
              </div>
              <p className="text-[11px] text-rose-200/80 leading-relaxed">
                This will overwrite stored credentials for <strong>{orgName}</strong> with random cryptographic garbage,
                permanently revoke client projects, sever webhook dispatchers, and record a permanent audit entry.
              </p>
            </div>

            {error && (
              <div className="p-2.5 bg-rose-950/60 border border-rose-800 rounded-lg text-xs text-rose-400 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label className="text-xs text-slate-400 block mb-1">
                Type <code className="text-amber-400 font-mono">CONFIRM_SHRED_AND_OFFBOARD</code> to confirm:
              </label>
              <input
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder="CONFIRM_SHRED_AND_OFFBOARD"
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs font-mono text-slate-200 focus:outline-none focus:border-rose-500"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg text-xs text-slate-400 hover:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={confirmText !== 'CONFIRM_SHRED_AND_OFFBOARD' || loading}
                onClick={handleExecute}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-medium text-xs transition"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Flame className="w-4 h-4" />}
                Shred Credentials & Offboard
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
