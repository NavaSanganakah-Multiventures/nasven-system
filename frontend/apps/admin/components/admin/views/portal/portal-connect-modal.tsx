'use client';

import React, { useState } from 'react';
import { X, Shield, Github, Cloud, MessageSquare, CreditCard, ExternalLink, Loader2 } from 'lucide-react';
import { PortalApi } from './portal-api';

interface PortalConnectModalProps {
  isOpen: boolean;
  onClose: () => void;
  provider: 'github' | 'cloudflare' | 'whatsapp' | 'razorpay' | null;
  orgId: string;
  token: string | null;
  onSuccess: () => void;
}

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
      const payloadSecret = provider === 'github' ? 'installation_token_mintable' : secret.trim();
      const res = await PortalApi.connectProvider(token, {
        orgId,
        provider,
        externalId: externalId.trim() || null,
        secret: payloadSecret,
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

  const titles: Record<string, { name: string; icon: any; hint: string }> = {
    github: {
      name: 'GitHub App Installation',
      icon: Github,
      hint: 'Install our GitHub App on your GitHub account/organization to grant repository access.',
    },
    cloudflare: {
      name: 'Cloudflare Pages & DNS',
      icon: Cloud,
      hint: 'Provide a scoped Cloudflare API token with Pages and DNS Edit permissions.',
    },
    whatsapp: {
      name: 'WhatsApp Business API',
      icon: MessageSquare,
      hint: 'Provide your Meta Cloud API Phone Number ID and Permanent System User Access Token.',
    },
    razorpay: {
      name: 'Razorpay / Payment Gateway',
      icon: CreditCard,
      hint: 'Enter your Payment Gateway Key ID and Key Secret for automatic payment collection.',
    },
  };

  const current = titles[provider] || { name: provider, icon: Shield, hint: '' };
  const Icon = current.icon;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="bg-[#0b101d] border border-slate-800 rounded-2xl w-full max-w-lg p-6 shadow-2xl text-slate-100 animate-in fade-in zoom-in-95">
        <div className="flex items-start justify-between pb-4 border-b border-slate-800/80">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-800/80 border border-slate-700/60 flex items-center justify-center text-amber-400">
              <Icon className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-100 flex items-center gap-2">
                <span>{current.name}</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  AES-256-GCM
                </span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">{current.hint}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-500 hover:text-slate-300 transition-colors p-1"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {error && (
            <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl text-xs text-rose-400">
              {error}
            </div>
          )}

          {provider === 'github' && (
            <div className="space-y-4">
              <div className="p-3.5 bg-slate-900/80 border border-slate-800 rounded-xl text-xs text-slate-300 space-y-2">
                <p className="font-medium text-amber-400">Step 1: Install GitHub App</p>
                <p className="text-slate-400">
                  Click the button below to authorize the NASVEN GitHub App on your repositories:
                </p>
                <a
                  href="https://github.com/apps/nasven-app/installations/new"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-amber-400" />
                  <span>Open GitHub App Installation</span>
                </a>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Step 2: Enter Numeric Installation ID
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 59281920"
                  value={externalId}
                  onChange={(e) => setExternalId(e.target.value)}
                  className="w-full bg-slate-950/70 border border-slate-800 focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-xs text-slate-100 placeholder:text-slate-600 outline-none transition-colors"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Found in the URL after installation: /settings/installations/[ID]
                </p>
              </div>
            </div>
          )}

          {provider === 'cloudflare' && (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Cloudflare Account ID
                </label>
                <input
                  type="text"
                  required
                  placeholder="32-character hexadecimal Account ID"
                  value={externalId}
                  onChange={(e) => setExternalId(e.target.value)}
                  className="w-full bg-slate-950/70 border border-slate-800 focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-xs text-slate-100 placeholder:text-slate-600 outline-none transition-colors"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Scoped API Token (Pages + DNS Edit)
                </label>
                <input
                  type="password"
                  required
                  placeholder="Cloudflare API Token with Pages Edit & DNS permissions"
                  value={secret}
                  onChange={(e) => setSecret(e.target.value)}
                  className="w-full bg-slate-950/70 border border-slate-800 focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-xs text-slate-100 placeholder:text-slate-600 outline-none transition-colors"
                />
              </div>
            </div>
          )}

          {provider === 'whatsapp' && (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Phone Number ID
                </label>
                <input
                  type="text"
                  required
                  placeholder="Meta Phone Number ID"
                  value={externalId}
                  onChange={(e) => setExternalId(e.target.value)}
                  className="w-full bg-slate-950/70 border border-slate-800 focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-xs text-slate-100 placeholder:text-slate-600 outline-none transition-colors"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  System User Access Token
                </label>
                <input
                  type="password"
                  required
                  placeholder="Permanent Access Token (EAAG...)"
                  value={secret}
                  onChange={(e) => setSecret(e.target.value)}
                  className="w-full bg-slate-950/70 border border-slate-800 focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-xs text-slate-100 placeholder:text-slate-600 outline-none transition-colors"
                />
              </div>
            </div>
          )}

          {provider === 'razorpay' && (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Key ID
                </label>
                <input
                  type="text"
                  required
                  placeholder="rzp_live_..."
                  value={externalId}
                  onChange={(e) => setExternalId(e.target.value)}
                  className="w-full bg-slate-950/70 border border-slate-800 focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-xs text-slate-100 placeholder:text-slate-600 outline-none transition-colors"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Key Secret
                </label>
                <input
                  type="password"
                  required
                  placeholder="Payment Gateway Key Secret"
                  value={secret}
                  onChange={(e) => setSecret(e.target.value)}
                  className="w-full bg-slate-950/70 border border-slate-800 focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-xs text-slate-100 placeholder:text-slate-600 outline-none transition-colors"
                />
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-800/80">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-slate-200 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 transition-colors disabled:opacity-50"
            >
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Encrypt & Save to Vault</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
