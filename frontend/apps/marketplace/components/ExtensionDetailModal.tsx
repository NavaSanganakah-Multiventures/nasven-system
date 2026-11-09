'use client';

import React, { useState } from 'react';
import {
  X,
  ShieldCheck,
  Check,
  Copy,
  ExternalLink,
  Code2,
  Terminal,
  Settings2,
  Lock,
} from 'lucide-react';
import { Extension, InstalledExt } from './ExtensionCard';
import { useAuth } from '../lib/auth-context';

interface ExtensionDetailModalProps {
  extension: Extension | null;
  installed?: InstalledExt;
  onClose: () => void;
  onOpenInstall: (ext: Extension) => void;
  onRequestLogin: () => void;
}

export const ExtensionDetailModal: React.FC<ExtensionDetailModalProps> = ({
  extension,
  installed,
  onClose,
  onOpenInstall,
  onRequestLogin,
}) => {
  const { isAuthenticated, canManageExtensions } = useAuth();
  const [copied, setCopied] = useState<string | null>(null);

  if (!extension) return null;

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopied(label);
    setTimeout(() => setCopied(null), 2000);
  };

  const webhookUrl = `https://api.nasven.com/api/v1/marketplace/webhooks/${extension.slug}`;
  const isInstalled = Boolean(installed);

  const sampleCurl = `curl -X POST "https://api.nasven.com/api/v1/marketplace/quick-actions/send-message" \\
  -H "Authorization: Bearer <ACCESS_TOKEN>" \\
  -H "x-org-id: <ORG_ID>" \\
  -H "Content-Type: application/json" \\
  -d '{"to": "+919876543210", "body": "Namaste from Nasven!"}'`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-fade-in">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-slate-900 border border-slate-800 shadow-2xl p-6 sm:p-8 text-slate-100 relative">
        <div className="flex items-start justify-between pb-4 border-b border-slate-800">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-sky-600 to-indigo-600 flex items-center justify-center font-bold text-xl text-white shadow-xl">
              {extension.name.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-bold text-white tracking-tight">{extension.name}</h2>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-sky-500/10 text-sky-400 border border-sky-500/20">
                  {extension.category}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">Engine Provider: {extension.provider}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-5 space-y-6 text-xs text-slate-300">
          <div>
            <h4 className="text-xs font-semibold text-slate-200 uppercase tracking-wider font-mono mb-1.5">
              Description & Scope
            </h4>
            <p className="leading-relaxed text-slate-300">{extension.description}</p>
          </div>

          <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800/80 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-200 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>Zero Core Pollution Law (Rule 13)</span>
              </span>
              <span className="text-[10px] text-slate-400 font-mono">100% In-Database Mesh</span>
            </div>
            <p className="text-slate-400 leading-relaxed text-[11px]">
              This integration connects via abstract provider interfaces. Your core databases, student ledgers, and CRM contacts remain 100% sovereign and unpolluted. All vendor API tokens are encrypted in hardware with AES-256-GCM.
            </p>
          </div>

          <div>
            <h4 className="text-xs font-semibold text-slate-200 uppercase tracking-wider font-mono mb-2">
              Prerequisites & Required Parameters
            </h4>
            <div className="grid grid-cols-2 gap-2">
              {extension.requiredFields.map((f) => (
                <div key={f} className="p-2.5 rounded-xl bg-slate-950 border border-slate-800/80 font-mono text-[11px] text-slate-300 flex items-center justify-between">
                  <span>{f}</span>
                  <Lock className="w-3.5 h-3.5 text-slate-500" />
                </div>
              ))}
            </div>
          </div>

          {/* Webhook Endpoint Guide */}
          <div>
            <h4 className="text-xs font-semibold text-slate-200 uppercase tracking-wider font-mono mb-2">
              Inbound Webhook Endpoint (Sub-10ms)
            </h4>
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 font-mono text-[11px] text-slate-300 flex items-center justify-between">
              <span className="truncate mr-2">{webhookUrl}</span>
              <button
                onClick={() => copyToClipboard(webhookUrl, 'webhook')}
                className="p-1 rounded-lg hover:bg-slate-800 text-sky-400 flex items-center gap-1 shrink-0"
              >
                {copied === 'webhook' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied === 'webhook' ? 'Copied' : 'Copy URL'}</span>
              </button>
            </div>
          </div>

          {/* Sample cURL invocation */}
          <div>
            <h4 className="text-xs font-semibold text-slate-200 uppercase tracking-wider font-mono mb-2">
              Programmatic API Quick Action Sample
            </h4>
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 relative">
              <pre className="font-mono text-[10px] text-sky-300 overflow-x-auto whitespace-pre-wrap">
                {sampleCurl}
              </pre>
              <button
                onClick={() => copyToClipboard(sampleCurl, 'curl')}
                className="absolute top-2.5 right-2.5 p-1 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 text-[10px] flex items-center gap-1 font-mono"
              >
                {copied === 'curl' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                <span>{copied === 'curl' ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>

          {/* Footer Action */}
          <div className="pt-4 border-t border-slate-800 flex items-center justify-end gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white transition-colors"
            >
              Close
            </button>
            {!isAuthenticated ? (
              <button
                onClick={() => {
                  onClose();
                  onRequestLogin();
                }}
                className="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold shadow-lg shadow-sky-600/20 transition-all cursor-pointer"
              >
                Sign In to Install
              </button>
            ) : canManageExtensions ? (
              <button
                onClick={() => {
                  onClose();
                  onOpenInstall(extension);
                }}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold shadow-lg shadow-sky-600/20 transition-all cursor-pointer"
              >
                <Settings2 className="w-4 h-4" />
                <span>{isInstalled ? 'Update Configuration' : 'Install & Configure'}</span>
              </button>
            ) : (
              <span className="text-[11px] text-slate-400 italic">
                Requires OWNER or ADMIN permission
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
