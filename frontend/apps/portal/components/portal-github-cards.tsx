'use client';

import React from 'react';
import { Key, Lock, Trash2, Plus, GitCommit } from 'lucide-react';
import { GitHubCommit, GitHubSecret } from '../lib/portal-github-api';

interface SecretsCardProps {
  secrets: GitHubSecret[];
  onAddSecret: () => void;
  onDeleteSecret: (name: string) => void;
}

export function PortalRepoSecretsCard({
  secrets,
  onAddSecret,
  onDeleteSecret,
}: SecretsCardProps) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-[#0b1021] p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Key className="w-4 h-4 text-emerald-400" />
          <h4 className="text-xs font-semibold text-white uppercase tracking-wider">
            GitHub Actions Secrets ({secrets.length})
          </h4>
        </div>
        <button
          onClick={onAddSecret}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-medium text-xs transition cursor-pointer shadow-md shadow-emerald-500/20"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Secret</span>
        </button>
      </div>

      {secrets.length === 0 ? (
        <div className="text-center py-6 text-slate-500 text-xs border border-dashed border-slate-800 rounded-xl">
          No GitHub Actions secrets configured yet.
        </div>
      ) : (
        <div className="divide-y divide-slate-800/80">
          {secrets.map((s) => (
            <div key={s.name} className="py-3 flex items-center justify-between gap-4 text-xs">
              <div className="flex items-center gap-2.5">
                <Lock className="w-3.5 h-3.5 text-slate-400" />
                <span className="font-mono font-medium text-slate-200">{s.name}</span>
              </div>
              <div className="flex items-center gap-4">
                <span className="text-[10px] text-slate-500 font-mono">
                  Updated {new Date(s.updatedAt).toLocaleDateString()}
                </span>
                <button
                  onClick={() => onDeleteSecret(s.name)}
                  className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 transition cursor-pointer"
                  title="Delete secret"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function PortalRepoCommitsCard({ commits }: { commits: GitHubCommit[] }) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-[#0b1021] p-5 space-y-3">
      <div className="flex items-center gap-2">
        <GitCommit className="w-4 h-4 text-emerald-400" />
        <h4 className="text-xs font-semibold text-white uppercase tracking-wider">
          Recent Commits ({commits.length})
        </h4>
      </div>
      <div className="space-y-2">
        {commits.map((c) => (
          <div
            key={c.sha}
            className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800/60 flex items-center justify-between gap-4 text-xs"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-mono text-emerald-400 shrink-0 text-[11px]">{c.sha}</span>
              <span className="text-slate-300 truncate text-[11px]">{c.message}</span>
            </div>
            <span className="text-[10px] text-slate-500 shrink-0 font-mono">{c.author}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

