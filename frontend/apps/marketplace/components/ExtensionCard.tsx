'use client';

import React from 'react';
import { ShieldCheck, Check, Settings2, Trash2, ArrowUpRight, Power } from 'lucide-react';

export interface Extension {
  id: string;
  slug: string;
  name: string;
  category: string;
  provider: string;
  description: string;
  iconUrl?: string;
  requiredFields: string[];
  isActive: boolean;
}

export interface InstalledExt {
  id: string;
  slug: string;
  name: string;
  isEnabled: boolean;
  webhookSecret?: string;
  installedAt: string;
}

interface ExtensionCardProps {
  extension: Extension;
  installed?: InstalledExt;
  onInstall: (ext: Extension) => void;
  onUninstall: (slug: string) => void;
  onToggle: (slug: string, isEnabled: boolean) => void;
}

export const ExtensionCard: React.FC<ExtensionCardProps> = ({
  extension,
  installed,
  onInstall,
  onUninstall,
  onToggle,
}) => {
  const isInstalled = Boolean(installed);
  const isEnabled = installed?.isEnabled ?? false;

  const categoryColor: Record<string, string> = {
    MESSAGING: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    TELEPHONY: 'bg-sky-500/10 text-sky-400 border-sky-500/20',
    PAYMENTS: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
    UTILITY: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
  };

  return (
    <div className="flex flex-col justify-between p-5 rounded-2xl bg-slate-900/70 border border-slate-800 hover:border-slate-700 transition-all shadow-lg hover:shadow-slate-900/50 backdrop-blur-md">
      <div>
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center font-bold text-lg text-sky-400">
              {extension.name.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <h3 className="font-semibold text-slate-100 text-base leading-tight">
                {extension.name}
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">By {extension.provider}</p>
            </div>
          </div>
          <span
            className={`text-[10px] font-semibold px-2.5 py-1 rounded-full border ${
              categoryColor[extension.category] || 'bg-slate-800 text-slate-300 border-slate-700'
            }`}
          >
            {extension.category}
          </span>
        </div>

        <p className="text-xs text-slate-300 leading-relaxed line-clamp-3 mb-4">
          {extension.description}
        </p>

        {isInstalled && installed?.webhookSecret && (
          <div className="mb-4 p-2.5 rounded-lg bg-slate-950/80 border border-slate-800 text-[11px] font-mono text-slate-400 flex items-center justify-between">
            <span>Webhook: /api/v1/marketplace/webhooks/{extension.slug}</span>
            <span className="text-sky-400 flex items-center gap-1 font-sans">
              <ShieldCheck className="w-3.5 h-3.5" /> Active
            </span>
          </div>
        )}
      </div>

      <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2">
        {isInstalled ? (
          <>
            <div className="flex items-center gap-2">
              <button
                onClick={() => onToggle(extension.slug, !isEnabled)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  isEnabled
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20'
                    : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Power className="w-3.5 h-3.5" />
                {isEnabled ? 'Enabled' : 'Disabled'}
              </button>
              <button
                onClick={() => onInstall(extension)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 border border-transparent hover:border-slate-700 transition-colors"
                title="Configure Credentials"
              >
                <Settings2 className="w-4 h-4" />
              </button>
            </div>
            <button
              onClick={() => onUninstall(extension.slug)}
              className="p-1.5 rounded-lg text-rose-400/80 hover:text-rose-400 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/20 transition-colors"
              title="Uninstall Extension"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </>
        ) : (
          <button
            onClick={() => onInstall(extension)}
            className="w-full flex items-center justify-center gap-1.5 py-2 px-4 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold shadow-md shadow-sky-600/20 transition-all"
          >
            <span>Install Extension</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};

