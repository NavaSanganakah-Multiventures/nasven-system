'use client';

import React from 'react';
import { ShieldCheck, Check, Settings2, Trash2, ArrowUpRight, Power, Info, Lock } from 'lucide-react';
import { useAuth } from '../lib/auth-context';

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
  hasConfig?: boolean;
  maskedConfig?: Record<string, string>;
}

interface ExtensionCardProps {
  extension: Extension;
  installed?: InstalledExt;
  onInstall: (ext: Extension) => void;
  onUninstall: (slug: string) => void;
  onToggle: (slug: string, isEnabled: boolean) => void;
  onViewDetails: (ext: Extension) => void;
  onRequestLogin: () => void;
}

export const ExtensionCard: React.FC<ExtensionCardProps> = ({
  extension,
  installed,
  onInstall,
  onUninstall,
  onToggle,
  onViewDetails,
  onRequestLogin,
}) => {
  const { isAuthenticated, canManageExtensions } = useAuth();
  const isInstalled = Boolean(installed);
  const isEnabled = installed?.isEnabled ?? false;

  const categoryColor: Record<string, string> = {
    MESSAGING: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    TELEPHONY: 'bg-sky-500/10 text-sky-400 border-sky-500/20',
    PAYMENTS: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
    UTILITY: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
  };

  return (
    <div className="flex flex-col justify-between p-5 rounded-3xl bg-slate-900/70 border border-slate-800 hover:border-slate-700/80 transition-all shadow-xl hover:shadow-2xl hover:shadow-slate-950/80 backdrop-blur-md relative overflow-hidden group">
      {/* Corner badge for active vault */}
      {isInstalled && (
        <div className="absolute top-0 right-0 px-3 py-1 bg-emerald-500/15 border-b border-l border-emerald-500/30 rounded-bl-xl text-[10px] font-mono text-emerald-400 flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          <span>VAULT ACTIVE</span>
        </div>
      )}

      <div>
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-sky-600 to-indigo-600 flex items-center justify-center font-bold text-lg text-white shadow-md">
              {extension.name.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <h3 className="font-semibold text-slate-100 text-sm leading-tight">
                {extension.name}
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">By {extension.provider}</p>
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

        {isInstalled && installed?.maskedConfig && Object.keys(installed.maskedConfig).length > 0 && (
          <div className="mb-3 p-2.5 rounded-xl bg-slate-950/80 border border-slate-800/80 text-[11px] font-mono text-slate-400 space-y-1">
            <div className="text-[10px] uppercase font-bold text-slate-500 flex items-center gap-1">
              <Lock className="w-3 h-3 text-emerald-400" />
              <span>AES-256 Encrypted Configuration</span>
            </div>
            {Object.entries(installed.maskedConfig).slice(0, 2).map(([k, v]) => (
              <div key={k} className="flex items-center justify-between">
                <span className="text-slate-400">{k}:</span>
                <span className="text-slate-200">{v}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2">
        <button
          onClick={() => onViewDetails(extension)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <Info className="w-3.5 h-3.5 text-sky-400" />
          <span>Details</span>
        </button>

        {isInstalled ? (
          <div className="flex items-center gap-2">
            {canManageExtensions && (
              <>
                <button
                  onClick={() => onToggle(extension.slug, !isEnabled)}
                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                    isEnabled
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20'
                      : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Power className="w-3 h-3" />
                  <span>{isEnabled ? 'On' : 'Off'}</span>
                </button>
                <button
                  onClick={() => onInstall(extension)}
                  className="p-1.5 rounded-xl text-slate-400 hover:text-slate-200 hover:bg-slate-800 border border-slate-800 transition-colors cursor-pointer"
                  title="Update Credentials"
                >
                  <Settings2 className="w-4 h-4" />
                </button>
                <button
                  onClick={() => onUninstall(extension.slug)}
                  className="p-1.5 rounded-xl text-rose-400 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/20 transition-colors cursor-pointer"
                  title="Uninstall Extension"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        ) : !isAuthenticated ? (
          <button
            onClick={onRequestLogin}
            className="flex items-center gap-1.5 py-1.5 px-3.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold shadow-md shadow-sky-600/20 transition-all cursor-pointer"
          >
            <span>Sign In to Install</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        ) : canManageExtensions ? (
          <button
            onClick={() => onInstall(extension)}
            className="flex items-center gap-1.5 py-1.5 px-3.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold shadow-md shadow-sky-600/20 transition-all cursor-pointer"
          >
            <span>Install</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        ) : (
          <span className="text-[11px] text-slate-500 italic">Admin Only</span>
        )}
      </div>
    </div>
  );
};
