'use client';

import React, { useState } from 'react';
import { Webhook, Plus, Trash2, Send } from 'lucide-react';
import { WebhookItem, WebhookLogItem, integrationsApi } from '@/lib/integrations-api';

interface WebhooksPanelProps {
  token: string | null;
  webhooks: WebhookItem[];
  logs: WebhookLogItem[];
  activeSubTab: 'webhooks' | 'logs';
  onRefresh: () => void;
}

export function WebhooksPanel({ token, webhooks, logs, activeSubTab, onRefresh }: WebhooksPanelProps) {
  const [isCreating, setIsCreating] = useState(false);
  const [url, setUrl] = useState('');
  const [events] = useState<string[]>(['invoice.created', 'contact.created']);
  const [testResult, setTestResult] = useState<{ id: string; msg: string; ok: boolean } | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !url.trim()) return;
    const res = await integrationsApi.createWebhook(token, { targetUrl: url.trim(), events });
    if (res.success) {
      setIsCreating(false);
      setUrl('');
      onRefresh();
    }
  };

  const handleTest = async (id: string) => {
    if (!token) return;
    setTestResult({ id, msg: 'पिंग भेजा जा रहा है...', ok: true });
    const res = await integrationsApi.testWebhook(token, id);
    if (res.success && res.data) {
      setTestResult({ id, msg: `सफल! HTTP ${res.data.statusCode} (${res.data.statusText})`, ok: true });
      onRefresh();
    } else {
      setTestResult({ id, msg: 'विफल (Target unreachable / error)', ok: false });
    }
  };

  const handleDelete = async (id: string) => {
    if (!token || !confirm('क्या आप इस Webhook को हटाना चाहते हैं?')) return;
    await integrationsApi.deleteWebhook(token, id);
    onRefresh();
  };

  if (activeSubTab === 'logs') {
    return (
      <div className="p-4 rounded-2xl bg-[#0a0f1d] border border-slate-800 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200">हालिया डिलीवरी प्रयास (Delivery Audit Logs)</h3>
        <div className="space-y-2">
          {logs.map((lg) => (
            <div key={lg.id} className="p-3 rounded-xl bg-slate-900/60 border border-slate-800/80 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2.5">
                <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                  lg.status_code >= 200 && lg.status_code < 300 ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                }`}>
                  HTTP {lg.status_code}
                </span>
                <span className="font-mono text-slate-300">{lg.event}</span>
              </div>
              <div className="flex items-center gap-3 text-[11px] text-slate-400 font-mono">
                <span>{lg.duration_ms}ms</span>
                <span>{new Date(lg.created_at).toLocaleTimeString()}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h3 className="text-sm font-semibold text-slate-200">पंजीकृत वेबहुक्स (Outbound Endpoints)</h3>
        <button
          onClick={() => setIsCreating(!isCreating)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 transition cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>नया Webhook जोड़ें</span>
        </button>
      </div>

      {isCreating && (
        <form onSubmit={handleCreate} className="p-4 rounded-2xl bg-[#0a0f1d] border border-slate-800 space-y-3">
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://your-crm.com/api/webhooks/nasven"
            required
            className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-amber-500"
          />
          <div className="flex gap-2">
            <button type="submit" className="px-4 py-2 rounded-xl text-xs font-semibold bg-amber-500 text-slate-950 font-bold">
              Webhook जोड़ें
            </button>
            <button type="button" onClick={() => setIsCreating(false)} className="px-4 py-2 rounded-xl text-xs text-slate-400 hover:text-slate-200">
              रद्द करें
            </button>
          </div>
        </form>
      )}

      <div className="space-y-3">
        {webhooks.map((w) => (
          <div key={w.id} className="p-4 rounded-2xl bg-[#0a0f1d] border border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs text-slate-200 break-all">{w.target_url}</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleTest(w.id)}
                  className="px-2.5 py-1 rounded-lg bg-cyan-500/20 text-cyan-300 text-[11px] font-semibold flex items-center gap-1 hover:bg-cyan-500/30"
                >
                  <Send className="w-3 h-3" />
                  <span>Test Ping</span>
                </button>
                <button onClick={() => handleDelete(w.id)} className="text-rose-400 hover:text-rose-300 p-1">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            {testResult && testResult.id === w.id && (
              <p className={`text-[11px] font-mono ${testResult.ok ? 'text-emerald-400' : 'text-rose-400'}`}>
                {testResult.msg}
              </p>
            )}
            <div className="flex flex-wrap gap-1">
              {w.events.map((ev, idx) => (
                <span key={idx} className="px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 text-[10px] font-mono">
                  {ev}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

