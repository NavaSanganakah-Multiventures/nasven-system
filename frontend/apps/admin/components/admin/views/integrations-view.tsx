'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Key, Webhook, Clock, RefreshCw } from 'lucide-react';
import { integrationsApi, ApiKeyItem, WebhookItem, WebhookLogItem } from '@/lib/integrations-api';
import { ApiKeysPanel } from './integrations/api-keys-panel';
import { WebhooksPanel } from './integrations/webhooks-panel';

interface IntegrationsViewProps {
  token: string | null;
}

export function IntegrationsView({ token }: IntegrationsViewProps) {
  const [activeSubTab, setActiveSubTab] = useState<'keys' | 'webhooks' | 'logs'>('keys');
  const [apiKeys, setApiKeys] = useState<ApiKeyItem[]>([]);
  const [webhooks, setWebhooks] = useState<WebhookItem[]>([]);
  const [logs, setLogs] = useState<WebhookLogItem[]>([]);
  const [loading, setLoading] = useState(false);

  const loadData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    const [keysRes, hooksRes, logsRes] = await Promise.all([
      integrationsApi.listApiKeys(token),
      integrationsApi.listWebhooks(token),
      integrationsApi.listWebhookLogs(token, 15),
    ]);
    if (keysRes.success && keysRes.data?.keys) setApiKeys(keysRes.data.keys);
    if (hooksRes.success && hooksRes.data?.webhooks) setWebhooks(hooksRes.data.webhooks);
    if (logsRes.success && logsRes.data?.logs) setLogs(logsRes.data.logs);
    setLoading(false);
  }, [token]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <div className="space-y-6">
      {/* View Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-2xl bg-[#090d1a] border border-slate-800 shadow-xl">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="px-2.5 py-0.5 rounded text-[11px] font-bold font-mono tracking-wider bg-purple-500/20 text-purple-300 border border-purple-500/30">
              RULE 09.8
            </span>
            <h2 className="text-xl font-bold text-slate-100 font-serif">कस्टम इंटीग्रेशन्स व वेबहुक्स मैनेजर</h2>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Inbound Scoped API Keys (SHA-256) & Outbound HMAC-Signed Webhook Event Pipeline
          </p>
        </div>
        <button
          onClick={loadData}
          disabled={loading}
          className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 transition cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>रिफ्रेश</span>
        </button>
      </div>

      {/* Sub Tabs */}
      <div className="flex gap-2 border-b border-slate-800 pb-2">
        <button
          onClick={() => setActiveSubTab('keys')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
            activeSubTab === 'keys'
              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Key className="w-3.5 h-3.5" />
          <span>Inbound API Keys ({apiKeys.length})</span>
        </button>
        <button
          onClick={() => setActiveSubTab('webhooks')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
            activeSubTab === 'webhooks'
              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Webhook className="w-3.5 h-3.5" />
          <span>Outbound Webhooks ({webhooks.length})</span>
        </button>
        <button
          onClick={() => setActiveSubTab('logs')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
            activeSubTab === 'logs'
              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          <span>डिलीवरी ऑडिट लॉग्स ({logs.length})</span>
        </button>
      </div>

      {activeSubTab === 'keys' ? (
        <ApiKeysPanel token={token} apiKeys={apiKeys} onRefresh={loadData} />
      ) : (
        <WebhooksPanel
          token={token}
          webhooks={webhooks}
          logs={logs}
          activeSubTab={activeSubTab}
          onRefresh={loadData}
        />
      )}
    </div>
  );
}
