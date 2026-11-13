'use client';

import React, { useState } from 'react';
import { Shield, Key, AlertCircle, X, Lock } from 'lucide-react';
import { PortalGithubApi } from '../lib/portal-github-api';

interface PortalSecretDialogProps {
  isOpen: boolean;
  token: string;
  owner: string;
  repo: string;
  onClose: () => void;
  onSuccess: () => void;
}

export function PortalSecretDialog({
  isOpen,
  token,
  owner,
  repo,
  onClose,
  onSuccess,
}: PortalSecretDialogProps) {
  const [name, setName] = useState('');
  const [value, setValue] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !value) {
      setError('Both Secret Name and Value are required');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await PortalGithubApi.setSecret(token, owner, repo, name.trim(), value);
      if (!res.ok) {
        throw new Error(res.error || 'Failed to save secret');
      }
      setName('');
      setValue('');
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to save secret');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-[#0b1021] p-6 shadow-2xl relative space-y-5">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 text-slate-400 hover:text-white transition cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-white">Add GitHub Actions Secret</h3>
            <p className="text-xs text-slate-400 font-mono">
              {owner}/{repo}
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3.5 flex items-start gap-3 text-xs text-emerald-300">
          <Shield className="w-4 h-4 shrink-0 text-emerald-400 mt-0.5" />
          <span>
            Encrypted client-side using <strong>Libsodium Sealed Box</strong> with repository public key.
            Once saved, neither GitHub nor NASVEN can reveal the plaintext.
          </span>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Secret Name (e.g. DATABASE_URL, API_KEY)
            </label>
            <div className="relative">
              <Key className="w-4 h-4 absolute left-3.5 top-3 text-slate-500" />
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value.toUpperCase())}
                placeholder="MY_SECRET_NAME"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-emerald-500 font-mono uppercase"
                disabled={loading}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Secret Value
            </label>
            <textarea
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="Paste secret or API credential here..."
              rows={4}
              className="w-full p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-emerald-500 font-mono"
              disabled={loading}
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 rounded-xl text-xs text-slate-400 hover:text-white bg-slate-900 hover:bg-slate-800 border border-slate-800 transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 rounded-xl text-xs font-medium text-slate-950 bg-emerald-500 hover:bg-emerald-400 transition cursor-pointer flex items-center gap-2 shadow-lg shadow-emerald-500/20"
            >
              {loading ? 'Encrypting & Storing...' : 'Save & Encrypt Secret'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

