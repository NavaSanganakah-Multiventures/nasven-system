'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { GitBranch, ExternalLink, RefreshCw, FolderGit2 } from 'lucide-react';
import {
  PortalGithubApi,
  GitHubRepo,
  GitHubCommit,
  GitHubSecret,
} from '../lib/portal-github-api';
import { PortalSecretDialog } from './portal-secret-dialog';
import { PortalRepoSecretsCard, PortalRepoCommitsCard } from './portal-github-cards';

interface PortalGithubViewProps {
  token: string;
}

export function PortalGithubView({ token }: PortalGithubViewProps) {
  const [repos, setRepos] = useState<GitHubRepo[]>([]);
  const [selectedRepo, setSelectedRepo] = useState<GitHubRepo | null>(null);
  const [commits, setCommits] = useState<GitHubCommit[]>([]);
  const [secrets, setSecrets] = useState<GitHubSecret[]>([]);
  const [installInfo, setInstallInfo] = useState<{
    installUrl: string;
    isConfigured: boolean;
    appName: string;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [isSecretDialogOpen, setIsSecretDialogOpen] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [info, repoList] = await Promise.all([
        PortalGithubApi.getInstallUrl(token),
        PortalGithubApi.listRepositories(token),
      ]);
      setInstallInfo(info);
      setRepos(repoList);
      if (repoList.length > 0 && !selectedRepo) setSelectedRepo(repoList[0]);
    } catch (err: any) {
      console.error('[PORTAL-GH] Load error:', err);
    } finally {
      setLoading(false);
    }
  }, [token, selectedRepo]);

  const loadRepoDetails = useCallback(async (repo: GitHubRepo) => {
    try {
      const [cList, sList] = await Promise.all([
        PortalGithubApi.getCommits(token, repo.owner, repo.name),
        PortalGithubApi.listSecrets(token, repo.owner, repo.name),
      ]);
      setCommits(cList);
      setSecrets(sList);
    } catch (err: any) {
      console.error('[PORTAL-GH-DETAILS] Error:', err);
    }
  }, [token]);

  useEffect(() => { loadData(); }, [loadData]);
  useEffect(() => { if (selectedRepo) loadRepoDetails(selectedRepo); }, [selectedRepo, loadRepoDetails]);

  const handleDeleteSecret = async (secretName: string) => {
    if (!selectedRepo || !confirm(`Delete secret ${secretName}?`)) return;
    try {
      const res = await PortalGithubApi.deleteSecret(token, selectedRepo.owner, selectedRepo.name, secretName);
      if (res.ok) loadRepoDetails(selectedRepo);
      else alert(res.error || 'Failed to delete secret');
    } catch (err: any) {
      alert(err.message || 'Failed to delete secret');
    }
  };

  if (!repos.length && !loading) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-[#0b1021] p-8 text-center space-y-6 max-w-xl mx-auto my-8">
        <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 mx-auto">
          <FolderGit2 className="w-8 h-8" />
        </div>
        <div className="space-y-2">
          <h3 className="text-lg font-semibold text-white">Connect Your GitHub Account</h3>
          <p className="text-xs text-slate-400 leading-relaxed">
            Install the official NASVEN GitHub App on your account. You can select individual
            repositories or your entire workspace. We use zero-storage, 1-hour access tokens.
          </p>
        </div>
        {installInfo?.installUrl && (
          <a
            href={installInfo.installUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-medium text-xs transition cursor-pointer shadow-lg shadow-emerald-500/20"
          >
            <GitBranch className="w-4 h-4" />
            <span>Install & Connect GitHub App</span>
            <ExternalLink className="w-3.5 h-3.5 opacity-70" />
          </a>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-[#0b1021] p-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
            <GitBranch className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white">GitHub Repositories & Actions Secrets</h2>
            <p className="text-xs text-slate-400 font-mono">
              {repos.length} Repositories Connected • Libsodium Sealed Box
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {installInfo?.installUrl && (
            <a
              href={installInfo.installUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs text-slate-300 transition"
            >
              <span>Manage App</span>
              <ExternalLink className="w-3 h-3 text-slate-500" />
            </a>
          )}
          <button
            onClick={loadData}
            className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 transition cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="rounded-2xl border border-slate-800 bg-[#0b1021] p-4 space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 px-2 py-1">
            Repositories ({repos.length})
          </h3>
          <div className="space-y-1.5 max-h-[500px] overflow-y-auto pr-1">
            {repos.map((r) => {
              const isSelected = selectedRepo?.id === r.id;
              return (
                <button
                  key={r.id}
                  onClick={() => setSelectedRepo(r)}
                  className={`w-full text-left p-3 rounded-xl transition cursor-pointer flex flex-col gap-1 border ${
                    isSelected
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-white'
                      : 'bg-slate-900/40 hover:bg-slate-900 border-slate-800/60 text-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold font-mono truncate">{r.name}</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-slate-800 text-slate-400 border border-slate-700">
                      {r.isPrivate ? 'Private' : 'Public'}
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-500 font-mono">{r.owner}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-2 space-y-6">
          {selectedRepo && (
            <>
              <div className="rounded-2xl border border-slate-800 bg-[#0b1021] p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-semibold text-white flex items-center gap-2">
                      <span>{selectedRepo.fullName}</span>
                      <a href={selectedRepo.htmlUrl} target="_blank" rel="noreferrer" className="text-slate-400 hover:text-emerald-400 transition">
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </h3>
                    <p className="text-xs text-slate-400 font-mono">
                      Branch: <span className="text-emerald-400">{selectedRepo.defaultBranch}</span>
                    </p>
                  </div>
                </div>
              </div>

              <PortalRepoSecretsCard
                secrets={secrets}
                onAddSecret={() => setIsSecretDialogOpen(true)}
                onDeleteSecret={handleDeleteSecret}
              />

              <PortalRepoCommitsCard commits={commits} />
            </>
          )}
        </div>
      </div>

      {selectedRepo && (
        <PortalSecretDialog
          isOpen={isSecretDialogOpen}
          token={token}
          owner={selectedRepo.owner}
          repo={selectedRepo.name}
          onClose={() => setIsSecretDialogOpen(false)}
          onSuccess={() => loadRepoDetails(selectedRepo)}
        />
      )}
    </div>
  );
}
