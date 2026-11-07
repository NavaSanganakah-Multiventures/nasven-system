'use client';

import React, { useState } from 'react';
import { Key, Plus, Trash2, Copy, Check, Shield } from 'lucide-react';
import { ApiKeyItem, integrationsApi } from '@/lib/integrations-api';

interface ApiKeysPanelProps {
  token: string | null;
  apiKeys: ApiKeyItem[];
  onRefresh: () => void;
}

export function ApiKeysPanel({ token, apiKeys, onRefresh }: ApiKeysPanelProps) {
  const [isCreating, setIsCreating] = useState(false);
  const [name, setName] = useState('');
  const [scopes] = useState<string[]>(['crm:read', 'books:read']);
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !name.trim()) return;
    const res = await integrationsApi.createApiKey(token, {
      name: name.trim(),
      scopes,
      expiresInDays: 90,
    });
    if (res.success && res.data) {
      setRevealedKey(res.data.rawApiKey);
      setName('');
      setIsCreating(false);
      onRefresh();
    }
  };

  const handleRevoke = async (id: string) => {
    if (!token || !confirm('क्या आप इस API Key को निरस्त (Revoke) करना चाहते हैं?')) return;
    await integrationsApi.revokeApiKey(token, id);
    onRefresh();
  };

  return (
    <div className="space-y-4">
      {revealedKey && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/40 text-xs space-y-2">
          <div className="flex items-center justify-between text-amber-300 font-bold">
            <span className="flex items-center gap-1.5">
              <Shield className="w-4 h-4 text-amber-400" />
              नया API Key जनरेट हो चुका है (सुरक्षित कॉपी करें)
            </span>
            <button onClick={() => setRevealedKey(null)} className="text-slate-400 hover:text-slate-200">
              ✕
            </button>
          </div>
          <p className="text-[11px] text-slate-300">यह केवल एक बार दिखेगा। केवल SHA-256 हैश सुरक्षित रखा गया है:</p>
          <div className="flex items-center gap-2 p-2 rounded-xl bg-slate-950 border border-amber-500/30 font-mono text-amber-200 text-xs">
            <span className="flex-1 select-all break-all">{revealedKey}</span>
            <button
              onClick={() => {
                navigator.clipboard.writeText(revealedKey);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
              className="flex items-center gap-1 px-3 py-1 rounded bg-amber-500 text-slate-950 font-bold text-xs"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'कॉपी हुआ' : 'कॉपी करें'}</span>
            </button>
          </div>
        </div>
      )}

      <div className="flex justify-between items-center">
        <h3 className="text-sm font-semibold text-slate-200">सक्रिय API कुंजियाँ (Inbound Tokens)</h3>
        <button
          onClick={() => setIsCreating(!isCreating)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 transition cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>नया API Key बनाएँ</span>
        </button>
      </div>

      {isCreating && (
        <form onSubmit={handleCreate} className="p-4 rounded-2xl bg-[#0a0f1d] border border-slate-800 space-y-3">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="की का नाम (उदा. ERP & Zapier Sync)"
            required
            className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-amber-500"
          />
          <div className="flex gap-2">
            <button type="submit" className="px-4 py-2 rounded-xl text-xs font-semibold bg-amber-500 text-slate-950 font-bold">
              जनरेट करें
            </button>
            <button type="button" onClick={() => setIsCreating(false)} className="px-4 py-2 rounded-xl text-xs text-slate-400 hover:text-slate-200">
              रद्द करें
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {apiKeys.map((k) => (
          <div key={k.id} className="p-4 rounded-2xl bg-[#0a0f1d] border border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-200 text-xs">{k.name}</span>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-500/20 text-emerald-300">Active</span>
            </div>
            <p className="text-[11px] font-mono text-slate-400">{k.key_prefix}••••••••</p>
            <div className="flex flex-wrap gap-1">
              {k.scopes.map((s, idx) => (
                <span key={idx} className="px-1.5 py-0.5 rounded bg-slate-800 text-[9px] font-mono text-amber-300">
                  {s}
                </span>
              ))}
            </div>
            <div className="pt-2 flex justify-between items-center border-t border-slate-800 text-[10px] text-slate-500">
              <span>{new Date(k.created_at).toLocaleDateString()}</span>
              <button onClick={() => handleRevoke(k.id)} className="text-rose-400 hover:text-rose-300 flex items-center gap-1">
                <Trash2 className="w-3 h-3" />
                <span>Revoke</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

