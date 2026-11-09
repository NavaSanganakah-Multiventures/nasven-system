'use client';

import React, { useState } from 'react';
import { X, Lock, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { Extension } from './ExtensionCard';

interface InstallModalProps {
  extension: Extension | null;
  onClose: () => void;
  onSuccess: () => void;
}

export const InstallModal: React.FC<InstallModalProps> = ({ extension, onClose, onSuccess }) => {
  const [formData, setFormData] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!extension) return null;

  const handleInputChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    const token = typeof window !== 'undefined' ? localStorage.getItem('nasven_access_token') : null;
    const orgId = typeof window !== 'undefined' ? localStorage.getItem('nasven_active_org_id') : null;

    try {
      const res = await fetch(`https://api.nasven.com/api/v1/marketplace/install/${extension.slug}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(orgId ? { 'x-org-id': orgId } : {}),
        },
        body: JSON.stringify({ config: formData }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to save extension credentials');
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Installation failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl p-6 text-slate-100">
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div>
            <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
              <span>Configure {extension.name}</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">Sovereign In-House AES-256 Encrypted Vault</p>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="my-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 text-[11px] text-slate-400 flex items-start gap-2">
            <Lock className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>
              All API keys and authentication secrets are hardware encrypted on your dedicated VPS using AES-256-GCM.
            </span>
          </div>

          {extension.requiredFields.map((field) => (
            <div key={field} className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300 capitalize">
                {field.replace(/([A-Z])/g, ' $1').toLowerCase()}
              </label>
              <input
                type={field.toLowerCase().includes('token') || field.toLowerCase().includes('secret') ? 'password' : 'text'}
                required
                placeholder={`Enter ${field}`}
                value={formData[field] || ''}
                onChange={(e) => handleInputChange(field, e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-500 transition-colors font-mono"
              />
            </div>
          ))}

          <div className="pt-4 border-t border-slate-800 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex items-center gap-2 px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold shadow-md shadow-sky-600/20 transition-all disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Encrypting & Saving...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Save & Activate</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

