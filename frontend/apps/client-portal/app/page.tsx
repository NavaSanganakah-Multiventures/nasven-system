'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal (client.nasven.com) — the client sees ONLY their own org's
 * project: process timeline, GitHub connection status, and scan reports.
 * Auth comes from the shared .nasven.com SSO cookie (account.nasven.com);
 * every API call is org-scoped by the JWT on the server.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle, ExternalLink, FolderKanban, Github, Globe, Loader2, Lock, RefreshCw,
} from 'lucide-react';
import { API_BASE, LOGIN_HREF, apiGet, timeoutSignal, type Project, type ProjectDetail } from '@/lib/api';
import { STAGES, jobLabel, stageIndex, statusLabel } from '@/lib/labels';

type Phase = 'loading' | 'ready' | 'error' | 'unauthenticated';
type Banner = { kind: 'success' | 'error'; text: string } | null;

const dateLabel = (iso?: string | null): string | null => {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('hi-IN', { dateStyle: 'medium', timeStyle: 'short' });
};

const isOffProcess = (status: string) => status === 'paused' || status === 'archived';

const statusPill = (status: string) =>
  `rounded-full px-2 py-0.5 text-[10px] font-semibold ${
    isOffProcess(status) ? 'bg-white/10 text-mist-300' : 'bg-saffron-500/20 text-saffron-300'
  }`;

const jobStatusClass = (status: string) =>
  status === 'failed' ? 'text-alert-400' : status === 'completed' ? 'text-signal-400' : 'text-saffron-300';

const card = 'rounded-2xl border border-white/10 bg-ink-900/70';

function DetailSkeleton() {
  return (
    <div className="space-y-5" aria-hidden="true">
      <div className={`h-28 animate-pulse ${card}`} />
      <div className={`h-44 animate-pulse ${card}`} />
      <div className={`h-44 animate-pulse ${card}`} />
    </div>
  );
}

export default function ClientPortalPage() {
  const [phase, setPhase] = useState<Phase>('loading');
  const [refreshing, setRefreshing] = useState(false);
  const [listError, setListError] = useState('');
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<ProjectDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [banner, setBanner] = useState<Banner>(null);
  const [connectError, setConnectError] = useState('');
  const [connecting, setConnecting] = useState(false);
  // Always-mounted polite live region for detail-panel changes.
  const [announcement, setAnnouncement] = useState('');

  // Request counters drop stale responses: clicking project A then B quickly
  // must never let A's slower response overwrite B on screen.
  const selectedIdRef = useRef<string | null>(null);
  const listReq = useRef(0);
  const detailReq = useRef(0);
  const connectReq = useRef(0);

  const selectProject = useCallback((id: string | null) => {
    selectedIdRef.current = id;
    setSelectedId(id);
  }, []);

  const loadDetail = useCallback(async (id: string) => {
    const reqId = ++detailReq.current;
    setDetailLoading(true);
    setDetailError('');
    const res = await apiGet<ProjectDetail>(`/api/v1/client-work/portal/projects/${encodeURIComponent(id)}`);
    if (reqId !== detailReq.current) return; // a newer selection already won
    setDetailLoading(false);
    if (res.status === 401) {
      setPhase('unauthenticated');
      setDetail(null);
      return;
    }
    if (!res.data) {
      // Never keep showing the previous project's data after a failed load.
      setDetail(null);
      setDetailError(res.error ?? 'Project की जानकारी लोड नहीं हो पाई।');
      return;
    }
    setDetail(res.data);
    setAnnouncement(`${res.data.project.client_name} की जानकारी लोड हो गई।`);
  }, []);

  const loadProjects = useCallback(async (keepSelection: boolean) => {
    const reqId = ++listReq.current;
    setRefreshing(true);
    setListError('');
    const res = await apiGet<{ projects: Project[] }>('/api/v1/client-work/portal/projects');
    if (reqId !== listReq.current) return;
    setRefreshing(false);
    if (res.status === 401) {
      setPhase('unauthenticated');
      return;
    }
    if (!res.data) {
      setListError(res.error ?? 'Projects लोड नहीं हो पाए।');
      // A transient refresh failure must not wipe a working view: keep the
      // previous list/detail on screen and show the error inline instead.
      setPhase((p) => (p === 'ready' ? p : 'error'));
      return;
    }
    const list = res.data.projects ?? [];
    setProjects(list);
    setPhase('ready');
    const keep = keepSelection ? selectedIdRef.current : null;
    const next = list.find((p) => p.id === keep) ?? list[0] ?? null;
    selectProject(next?.id ?? null);
    if (next) await loadDetail(next.id);
    else {
      setDetail(null);
      setDetailError('');
    }
  }, [loadDetail, selectProject]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const gh = params.get('github');
    if (gh === 'connected') setBanner({ kind: 'success', text: '✅ GitHub सफलतापूर्वक connect हो गया।' });
    if (gh === 'error') setBanner({ kind: 'error', text: '⚠️ GitHub connect पूरा नहीं हुआ — कृपया फिर प्रयास करें।' });
    if (gh) {
      // Clear the spoofable result param so a refresh/share can't keep
      // showing a state this page did not verify.
      params.delete('github');
      const qs = params.toString();
      window.history.replaceState(null, '', qs ? `${window.location.pathname}?${qs}` : window.location.pathname);
    }
    void loadProjects(false);
    return () => {
      listReq.current++;
      detailReq.current++;
    };
  }, [loadProjects]);

  const selectAndLoad = useCallback((id: string) => {
    if (id === selectedIdRef.current) return;
    selectProject(id);
    connectReq.current++; // drop any in-flight GitHub connect for the old project
    setConnecting(false);
    setConnectError('');
    setDetail(null);
    setDetailError('');
    void loadDetail(id);
  }, [loadDetail, selectProject]);

  const connectGithub = async (projectId: string) => {
    const reqId = ++connectReq.current;
    setConnectError('');
    setConnecting(true);
    const connectUrl = `${API_BASE}/api/v1/client-work/portal/github/connect?projectId=${encodeURIComponent(projectId)}`;
    try {
      // Cross-origin redirect via fetch(manual) surfaces as opaqueredirect;
      // follow it by navigating the tab. A JSON error (e.g. not configured)
      // is shown inline instead of dumping raw JSON on the page.
      const res = await fetch(connectUrl, {
        credentials: 'include',
        redirect: 'manual',
        signal: timeoutSignal(15_000),
      });
      // The user may have switched projects while this was in flight: never
      // navigate for, or attribute an error to, a project no longer on screen.
      if (reqId !== connectReq.current || projectId !== selectedIdRef.current) return;
      if (res.type === 'opaqueredirect') {
        window.location.href = connectUrl;
        return;
      }
      const json: unknown = await res.json().catch(() => null);
      const message =
        typeof json === 'object' && json !== null && 'error' in json
          ? (json as { error?: { message?: unknown } }).error?.message
          : null;
      setConnectError(typeof message === 'string' ? message : 'GitHub connect अभी उपलब्ध नहीं है।');
    } catch {
      if (reqId === connectReq.current && projectId === selectedIdRef.current) {
        setConnectError('GitHub connect अभी उपलब्ध नहीं है।');
      }
    } finally {
      if (reqId === connectReq.current) setConnecting(false);
    }
  };

  const busy = phase === 'loading' || refreshing;
  const stageIdx = detail ? stageIndex(detail.project.status) : -1;

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-saffron-400">NASVEN Client Portal</p>
          <h1 className="mt-1 font-serif text-3xl font-bold text-mist-100">आपकी Website Project स्थिति</h1>
          <p className="mt-1 text-sm text-mist-400">Process, GitHub connection और deliverables — सब एक जगह।</p>
        </div>
        <button
          type="button"
          onClick={() => void loadProjects(true)}
          disabled={busy}
          className="inline-flex items-center gap-2 rounded-xl border border-saffron-500/30 bg-saffron-500/10 px-3.5 py-2 text-xs font-semibold text-saffron-300 transition hover:bg-saffron-500/20 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron-400"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} aria-hidden="true" /> Refresh
        </button>
      </header>

      {banner && (
        <p
          role={banner.kind === 'error' ? 'alert' : 'status'}
          className={`mt-6 rounded-xl border px-4 py-3 text-sm ${
            banner.kind === 'success'
              ? 'border-signal-500/30 bg-signal-500/10 text-signal-300'
              : 'border-alert-400/30 bg-alert-400/10 text-alert-400'
          }`}
        >
          {banner.text}
        </p>
      )}

      {phase === 'loading' && (
        <section className={`mt-12 p-8 text-center ${card}`} role="status" aria-live="polite">
          <Loader2 className="mx-auto h-6 w-6 animate-spin text-saffron-400" aria-hidden="true" />
          <p className="mt-3 text-sm text-mist-400">आपके projects लोड हो रहे हैं…</p>
        </section>
      )}

      {phase === 'unauthenticated' && (
        <section className={`mt-12 p-8 text-center ${card}`}>
          <Lock className="mx-auto h-8 w-8 text-saffron-400" aria-hidden="true" />
          <h2 className="mt-3 text-lg font-semibold text-mist-100">लॉगिन आवश्यक है</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-mist-400">
            Portal देखने के लिए अपने NASVEN account से login करें। Login के बाद आप इसी page पर वापस आ जाएँगे।
          </p>
          <a
            href={LOGIN_HREF}
            className="mt-5 inline-block rounded-xl bg-saffron-500 px-5 py-2.5 text-sm font-semibold text-black transition hover:bg-saffron-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron-300"
          >
            NASVEN Account से Login करें
          </a>
        </section>
      )}

      {phase === 'error' && (
        <section className={`mt-12 p-8 text-center ${card}`}>
          <AlertTriangle className="mx-auto h-8 w-8 text-alert-400" aria-hidden="true" />
          <h2 className="mt-3 text-lg font-semibold text-mist-100">Projects लोड नहीं हो पाए</h2>
          <p role="alert" className="mx-auto mt-1 max-w-md text-sm text-mist-400">{listError}</p>
          <button
            type="button"
            onClick={() => void loadProjects(true)}
            className="mt-5 rounded-xl bg-saffron-500 px-5 py-2.5 text-sm font-semibold text-black transition hover:bg-saffron-400"
          >
            फिर कोशिश करें
          </button>
        </section>
      )}

      {phase === 'ready' && projects.length === 0 && (
        <section className={`mt-12 p-8 text-center ${card}`}>
          <FolderKanban className="mx-auto h-8 w-8 text-saffron-400" aria-hidden="true" />
          <h2 className="mt-3 text-lg font-semibold text-mist-100">अभी कोई project नहीं मिला</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-mist-400">
            जब आपका project शुरू होगा, उसकी स्थिति यहाँ दिखेगी। किसी सवाल के लिए हमसे संपर्क करें: info@navasanganakah.com
          </p>
        </section>
      )}

      {phase === 'ready' && projects.length > 0 && (
        <div className="mt-8 grid grid-cols-1 gap-5 lg:grid-cols-[320px_1fr]">
          {/* Inline refresh failure: the last good data stays on screen. */}
          {listError && (
            <p role="alert" className="rounded-xl border border-alert-400/30 bg-alert-400/10 px-4 py-3 text-sm text-alert-400 lg:col-span-2">
              Refresh नहीं हो पाया: {listError}{' '}
              <button type="button" onClick={() => void loadProjects(true)} className="font-semibold underline underline-offset-2">
                फिर कोशिश करें
              </button>
            </p>
          )}

          {/* Project list */}
          <ul aria-label="आपके projects" className="space-y-3">
            {projects.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => selectAndLoad(p.id)}
                  aria-current={selectedId === p.id ? 'true' : undefined}
                  className={`w-full rounded-2xl border p-4 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron-400 ${
                    selectedId === p.id
                      ? 'border-saffron-500/50 bg-saffron-500/10'
                      : 'border-white/10 bg-ink-900/70 hover:border-white/25'
                  }`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-mist-100">{p.client_name}</span>
                    <span className={statusPill(p.status)}>{statusLabel(p.status)}</span>
                  </span>
                  {p.website_url && (
                    <span className="mt-1 flex items-center gap-1.5 text-[11px] text-mist-400">
                      <Globe className="h-3 w-3" aria-hidden="true" /> {p.website_url}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>

          {/* Detail */}
          <div className="space-y-5">
            {detailLoading && <DetailSkeleton />}

            {!detailLoading && detailError && (
              <section className={`p-6 ${card}`}>
                <p role="alert" className="flex items-center gap-2 text-sm text-alert-400">
                  <AlertTriangle className="h-4 w-4" aria-hidden="true" /> {detailError}
                </p>
                <button
                  type="button"
                  onClick={() => selectedId && void loadDetail(selectedId)}
                  className="mt-3 rounded-xl border border-saffron-500/30 bg-saffron-500/10 px-3.5 py-2 text-xs font-semibold text-saffron-300 transition hover:bg-saffron-500/20"
                >
                  फिर कोशिश करें
                </button>
              </section>
            )}

            {!detailLoading && detail && (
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
                    {detail.project.website_url && (
                      <a
                        href={detail.project.website_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-saffron-300 underline-offset-2 hover:underline"
                      >
                        <Globe className="h-3.5 w-3.5" aria-hidden="true" /> {detail.project.website_url}
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        <span className="sr-only"> (नई tab में खुलेगा)</span>
                      </a>
                    )}
                    {detail.project.github_repo && (
                      <a
                        href={`https://github.com/${detail.project.github_repo}`}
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
                                ? 'bg-saffron-500 text-black ring-2 ring-saffron-300/60'
                                : i < stageIdx
                                  ? 'bg-saffron-500/60 text-black'
                                  : 'bg-white/5 text-mist-400'
                            }`}
                          >
                            {s.label}
                          </span>
                          {i < STAGES.length - 1 && <span className="h-px w-3 bg-white/15" aria-hidden="true" />}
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
                    onClick={() => void connectGithub(detail.project.id)}
                    disabled={connecting}
                    className="mt-4 inline-flex items-center gap-2 rounded-xl bg-saffron-500 px-4 py-2 text-sm font-semibold text-black transition hover:bg-saffron-400 disabled:cursor-not-allowed disabled:opacity-60"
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
                      <li key={j.id} className="rounded-xl border border-white/10 bg-ink-950/60 px-3 py-2 text-xs text-mist-300">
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
        </div>
      )}

      <p className="sr-only" role="status" aria-live="polite">{announcement}</p>

      <footer className="mt-14 border-t border-white/10 pt-5 text-center text-[11px] text-mist-400">
        NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED · CIN: U62011MP2026OPC087708 · info@navasanganakah.com
      </footer>
    </main>
  );
}
