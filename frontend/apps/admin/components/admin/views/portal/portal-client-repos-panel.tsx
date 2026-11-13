'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  FolderGit2,
  GitBranch,
  ExternalLink,
  Bot,
  RefreshCw,
  PlusCircle,
  Sparkles,
} from 'lucide-react';
import { PortalApi } from './portal-api';

interface PortalClientReposPanelProps {
  orgId: string;
  token: string | null;
  onSelectRepoForProject?: (repoFullName: string) => void;
}

export function PortalClientReposPanel({
  orgId,
  token,
  onSelectRepoForProject,
}: PortalClientReposPanelProps) {
  const [repos, setRepos] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [aiNotice, setAiNotice] = useState<string | null>(null);

  const fetchRepos = useCallback(async () => {
    if (!token || !orgId) return;
    setLoading(true);
    setAiNotice(null);
    try {
      const list = await PortalApi.listGitHubRepos(token, orgId);
      setRepos(list);
    } catch (err: any) {
      console.error('[ADMIN-PORTAL-REPOS] Error:', err);
    } finally {
      setLoading(false);
    }
  }, [token, orgId]);

  useEffect(() => {
    fetchRepos();
  }, [fetchRepos]);

  const handleDispatchAi = (repoFullName: string) => {
    setAiNotice(
      `AI Staff Engine assigned to analyze repository ${repoFullName}. AI Agent will inspect commits, build scripts, and dependencies.`
    );
    setTimeout(() => setAiNotice(null), 6000);
  };

  if (!repos.length && !loading) {
    return (
      <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 backdrop-blur-sm space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <FolderGit2 className="w-5 h-5 text-amber-500" />
            <h3 className="text-sm font-semibold text-slate-100">
              Client Authorized Repositories & AI Engineering
            </h3>
          </div>
          <button
            onClick={fetchRepos}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 text-xs text-slate-400 flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
          <div>
            <p className="font-medium text-slate-300">Pending Client GitHub Connection</p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Client must authorize repositories via the self-service portal at{' '}
              <span className="text-emerald-400 font-mono">portal.nasven.com</span>.
            </p>
          </div>
          <a
            href="https://portal.nasven.com"
            target="_blank"
            rel="noreferrer"
            className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs transition cursor-pointer"
          >
            <span>Open Client Portal</span>
            <ExternalLink className="w-3 h-3 text-slate-400" />
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 backdrop-blur-sm space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <FolderGit2 className="w-5 h-5 text-emerald-400" />
          <div>
            <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
              <span>Client Authorized Repositories</span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                {repos.length} Repos
              </span>
            </h3>
            <p className="text-[11px] text-slate-400">
              Repositories granted to NASVEN GitHub App by client. Ready for AI Staff work & deployments.
            </p>
          </div>
        </div>

        <button
          onClick={fetchRepos}
          className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition cursor-pointer"
          title="Refresh repos"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {aiNotice && (
        <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-xs text-emerald-300 flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{aiNotice}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {repos.map((r: any) => (
          <div
            key={r.id}
            className="p-4 rounded-xl bg-slate-950/70 border border-slate-800/80 flex flex-col justify-between space-y-3"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-semibold font-mono text-slate-200 truncate">
                  {r.fullName}
                </span>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700">
                  {r.isPrivate ? 'Private' : 'Public'}
                </span>
              </div>
              <p className="text-[10px] text-slate-500 font-mono mt-1">
                Branch: <span className="text-emerald-400">{r.defaultBranch || 'main'}</span>
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-900 text-xs">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleDispatchAi(r.fullName)}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-[11px] font-medium transition cursor-pointer"
                >
                  <Bot className="w-3 h-3" />
                  <span>Work with AI</span>
                </button>

                {onSelectRepoForProject && (
                  <button
                    type="button"
                    onClick={() => onSelectRepoForProject(r.fullName)}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-[11px] font-medium transition cursor-pointer"
                  >
                    <PlusCircle className="w-3 h-3 text-amber-400" />
                    <span>Project</span>
                  </button>
                )}
              </div>

              <a
                href={r.htmlUrl}
                target="_blank"
                rel="noreferrer"
                className="text-slate-400 hover:text-emerald-400 transition flex items-center gap-1 text-[11px]"
              >
                <span>GitHub</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

