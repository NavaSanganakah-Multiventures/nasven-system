'use client';

/**
 * Client Portal — project detail panel: summary, process stepper, GitHub
 * connection, timeline and scan reports. Pure presentation: every state and
 * callback comes from the page, so nothing here can fetch or mutate on its own.
 */

import { AlertTriangle, ExternalLink, Github, Globe, Loader2 } from 'lucide-react';
import type { ProjectDetail } from '@/lib/api';
import { STAGES, card, dateLabel, githubRepoUrl, jobLabel, jobStatusClass, safeHttpUrl, stageIndex, statusLabel, statusPill } from '@/lib/labels';

interface Props {
  detail: ProjectDetail | null;
  loading: boolean;
  error: string;
  connecting: boolean;
  connectError: string;
  onRetry: () => void;
  onConnect: (projectId: string) => void;
}

function DetailSkeleton() {
  return (
    <div className="space-y-5" aria-hidden="true">
      <div className={`h-28 animate-pulse ${card}`} />
      <div className={`h-44 animate-pulse ${card}`} />
      <div className={`h-44 animate-pulse ${card}`} />
    </div>
  );
}

export function ProjectDetailPanel({ detail, loading, error, connecting, connectError, onRetry, onConnect }: Props) {
  const stageIdx = detail ? stageIndex(detail.project.status) : -1;
  const websiteUrl = detail ? safeHttpUrl(detail.project.website_url) : null;
  const repoUrl = detail ? githubRepoUrl(detail.project.github_repo) : null;

  return (
    <div className="space-y-5">
      {loading && <DetailSkeleton />}

      {!loading && error && (
        <section className={`p-6 ${card}`}>
          <p role="alert" className="flex items-center gap-2 text-sm text-alert-400">
            <AlertTriangle className="h-4 w-4" aria-hidden="true" /> {error}
          </p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-3 rounded-xl border border-saffron-500/30 bg-saffron-500/10 px-3.5 py-2 text-xs font-semibold text-saffron-300 transition hover:bg-saffron-500/20"
          >
            फिर कोशिश करें
          </button>
        </section>
      )}

      {!loading && detail && (
        <>
          {/* Project summary */}
          <section className={`p-5 ${card}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-serif text-xl font-bold text-mist-100">{detail.project.client_name}</h2>
                <p className="mt-1 text-xs text-mist-400">
                  शुरू हुआ: {dateLabel(detail.project.created_at) ?? '—'}
                  {detail.project.updated_at && <> · अंतिम update: {dateLabel(detail.project.updated_at)}</>}
                </p>
              </div>
              <span className={statusPill(detail.project.status)}>{statusLabel(detail.project.status)}</span>
            </div>
            <div className="mt-3 flex flex-wrap gap-4 text-xs">
              {websiteUrl && (
                <a
                  href={websiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-saffron-300 underline-offset-2 hover:underline"
                >
                  <Globe className="h-3.5 w-3.5" aria-hidden="true" /> {detail.project.website_url}
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  <span className="sr-only"> (नई tab में खुलेगा)</span>
                </a>
              )}
              {repoUrl && (
                <a
                  href={repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-saffron-300 underline-offset-2 hover:underline"
                >
                  <Github className="h-3.5 w-3.5" aria-hidden="true" /> {detail.project.github_repo}
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  <span className="sr-only"> (नई tab में खुलेगा)</span>
                </a>
              )}
            </div>
          </section>

          {/* Stepper */}
          {stageIdx >= 0 ? (
            <ol className="flex flex-wrap items-center gap-1.5" aria-label="Project की प्रक्रिया">
              {STAGES.map((s, i) => {
                const current = i === stageIdx;
                return (
                  <li key={s.id} className="flex items-center gap-1.5">
                    <span
                      aria-current={current ? 'step' : undefined}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                        current
                          ? 'bg-saffron-500 text-accent-contrast ring-2 ring-saffron-300/60'
                          : i < stageIdx
                            ? 'bg-saffron-500/60 text-accent-contrast'
                            : 'bg-surface-2 text-mist-400'
                      }`}
                    >
                      {s.label}
                    </span>
                    {i < STAGES.length - 1 && <span className="h-px w-3 bg-line-strong" aria-hidden="true" />}
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className="text-sm text-mist-400">
              इस project की स्थिति:{' '}
              <span className="font-semibold text-saffron-300">{statusLabel(detail.project.status)}</span>
            </p>
          )}

          {/* GitHub */}
          <section className={`p-5 ${card}`}>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-mist-100">
              <Github className="h-4 w-4 text-saffron-400" aria-hidden="true" /> GitHub Connection
            </h2>
            {detail.githubConnections.length === 0 ? (
              <p className="mt-2 text-sm text-mist-400">अभी GitHub connect नहीं हुआ है।</p>
            ) : (
              detail.githubConnections.map((g) => (
                <p key={g.id} className="mt-2 text-sm text-mist-300">
                  <span className="font-semibold text-mist-100">@{g.github_login}</span>
                  {g.repo_full_name ? ` · ${g.repo_full_name}` : ''}
                  {' · '}
                  <span className="text-saffron-300">
                    {g.status === 'connected' ? 'जुड़ा हुआ ✓' : g.status === 'manual' ? 'दर्ज' : g.status}
                  </span>
                </p>
              ))
            )}
            <button
              type="button"
              onClick={() => onConnect(detail.project.id)}
              disabled={connecting}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-saffron-500 px-4 py-2 text-sm font-semibold text-accent-contrast transition hover:bg-saffron-400 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {connecting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Github className="h-4 w-4" aria-hidden="true" />
              )}
              {detail.githubConnections.length ? 'GitHub फिर से Connect करें' : 'GitHub Connect करें'}
            </button>
            {connectError && <p className="mt-2 text-xs text-alert-400" role="alert">{connectError}</p>}
          </section>

          {/* Timeline */}
          <section className={`p-5 ${card}`}>
            <h2 className="text-sm font-semibold text-mist-100">Process Timeline</h2>
            {detail.events.length === 0 && <p className="mt-2 text-sm text-mist-400">अभी कोई update नहीं है।</p>}
            <ul className="mt-3 space-y-2.5">
              {detail.events.map((e) => (
                <li key={e.id} className="border-l-2 border-saffron-500/40 pl-3">
                  <p className="text-sm text-mist-100">{e.title}</p>
                  {e.detail && <p className="text-xs text-mist-400">{e.detail}</p>}
                  {e.created_at && (
                    <time dateTime={e.created_at} className="text-[10px] text-mist-400">
                      {dateLabel(e.created_at)}
                    </time>
                  )}
                </li>
              ))}
            </ul>
          </section>

          {/* Scrape jobs */}
          <section className={`p-5 ${card}`}>
            <h2 className="text-sm font-semibold text-mist-100">Website Scan Reports</h2>
            {detail.scrapeJobs.length === 0 && <p className="mt-2 text-sm text-mist-400">अभी कोई scan report नहीं है।</p>}
            <ul className="mt-3 space-y-2">
              {detail.scrapeJobs.map((j) => (
                <li key={j.id} className="rounded-xl border border-line bg-ink-950/60 px-3 py-2 text-xs text-mist-300">
                  <span className="break-all text-mist-100">{j.target_url}</span>
                  {' · '}
                  <span className={`font-semibold ${jobStatusClass(j.status)}`}>{jobLabel(j.status)}</span>
                  {j.result_summary && (
                    <span className="text-mist-400">
                      {' '}· content {String(j.result_summary.markdownChars ?? '—')} chars · links{' '}
                      {String(j.result_summary.internalLinks ?? 0)}/{String(j.result_summary.externalLinks ?? 0)}
                      {j.result_summary.images != null && <> · images {String(j.result_summary.images)}</>}
                    </span>
                  )}
                  {j.result_summary?.configured === false && (
                    <span className="text-mist-400"> · स्कैन सेवा अभी उपलब्ध नहीं है, job कतार में है</span>
                  )}
                  {j.error && <span className="text-alert-400"> · {j.error}</span>}
                  {j.created_at && (
                    <span className="block text-[10px] text-mist-400">
                      <time dateTime={j.created_at}>{dateLabel(j.created_at)}</time>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
