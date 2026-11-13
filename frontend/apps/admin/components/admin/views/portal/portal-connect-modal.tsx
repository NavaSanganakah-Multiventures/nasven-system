'use client';

import React, { useState } from 'react';
import { X, Cloud, MessageSquare, CreditCard, ExternalLink, Loader2, Github } from 'lucide-react';
import { PortalApi } from './portal-api';

interface PortalConnectModalProps {
  isOpen: boolean;
  onClose: () => void;
  provider: 'github' | 'cloudflare' | 'whatsapp' | 'razorpay' | null;
  orgId: string;
  token: string | null;
  onSuccess: () => void;
}

const PROVIDER_METAS = {
  github: {
    name: 'GitHub App Connection',
    icon: Github,
    hint: 'Client authorizes the NASVEN GitHub App from their self-service Client Portal.',
  },
  cloudflare: {
    name: 'Cloudflare Pages & DNS',
    icon: Cloud,
    hint: 'Provide a scoped Cloudflare API token with Pages and DNS Edit permissions.',
  },
  whatsapp: {
    name: 'WhatsApp Business API',
    icon: MessageSquare,
    hint: 'Provide your Meta Cloud API Phone Number ID and System User Access Token.',
  },
  razorpay: {
    name: 'Razorpay / Payment Gateway',
    icon: CreditCard,
    hint: 'Enter your Payment Gateway Key ID and Key Secret for payment collection.',
  },
};

export function PortalConnectModal({
  isOpen,
  onClose,
  provider,
  orgId,
  token,
  onSuccess,
}: PortalConnectModalProps) {
  const [secret, setSecret] = useState('');
  const [externalId, setExternalId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen || !provider) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !orgId) return;
    setError(null);
    setLoading(true);

    try {
      const res = await PortalApi.connectProvider(token, {
        orgId,
        provider,
        externalId: externalId.trim() || null,
        secret: secret.trim(),
      });

      if (res.ok) {
        setSecret('');
        setExternalId('');
        onSuccess();
        onClose();
      } else {
        setError(res.error || 'Connection failed');
      }
    } catch (err: any) {
      setError(err.message || 'Network error');
    } finally {
      setLoading(false);
    }
  };

  const meta = PROVIDER_METAS[provider] || { name: provider, icon: Cloud, hint: '' };
  const Icon = meta.icon;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="bg-[#0b101d] border border-slate-800 rounded-2xl w-full max-w-lg p-6 shadow-2xl text-slate-100">
        <div className="flex items-start justify-between pb-4 border-b border-slate-800/80">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-800/80 border border-slate-700/60 flex items-center justify-center text-amber-500">
              <Icon className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-100">{meta.name}</h3>
              <p className="text-xs text-slate-400 mt-0.5">{meta.hint}</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-300 p-1 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {provider === 'github' ? (
          <div className="mt-5 space-y-4">
            <div className="p-4 bg-slate-900/90 border border-slate-800 rounded-xl text-xs text-slate-300 space-y-3">
              <p className="font-semibold text-amber-400 flex items-center gap-1.5">
                <Github className="w-4 h-4" /> Client Self-Connect Protocol
              </p>
              <p className="text-slate-400 leading-relaxed">
                GitHub App connections are executed directly by the client inside their sovereign
                portal at <strong className="text-slate-200">portal.nasven.com</strong>. Clients
                select repositories and inject secrets securely with Libsodium sealed box encryption.
              </p>
              <div className="pt-2">
                <a
                  href="https://portal.nasven.com"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/30 text-xs font-medium transition cursor-pointer"
                >
                  <span>Open Client Portal (portal.nasven.com)</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-medium bg-slate-900 hover:bg-slate-800 text-slate-300 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {error && (
              <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl text-xs text-rose-400">
                {error}
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  {provider === 'cloudflare' ? 'Cloudflare Account ID' : provider === 'whatsapp' ? 'Phone Number ID' : 'Key ID'}
                </label>
                <input
                  type="text"
                  required
                  value={externalId}
                  onChange={(e) => setExternalId(e.target.value)}
                  className="w-full bg-slate-950/70 border border-slate-800 focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-xs text-slate-100 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  {provider === 'cloudflare' ? 'Scoped API Token' : provider === 'whatsapp' ? 'System Access Token' : 'Key Secret'}
                </label>
                <input
                  type="password"
                  required
                  value={secret}
                  onChange={(e) => setSecret(e.target.value)}
                  className="w-full bg-slate-950/70 border border-slate-800 focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-xs text-slate-100 outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-800/80">
              <button
                type="button"
                onClick={onClose}
                disabled={loading}
                className="px-4 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 disabled:opacity-50 cursor-pointer"
              >
                {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Encrypt & Save into Vault</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
