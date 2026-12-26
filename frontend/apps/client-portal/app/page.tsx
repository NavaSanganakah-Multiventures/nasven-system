'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal (client.nasven.com) — the client sees ONLY their own org's
 * project. Auth is the shared .nasven.com SSO cookie (account.nasven.com);
 * every API call is org-scoped by the JWT on the server.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { API_BASE, apiGet, timeoutSignal, type Project, type ProjectDetail } from '@/lib/api';
import { ProjectDetailPanel } from './components/project-detail';
import { ProjectList } from './components/project-list';
import { PortalEmpty, PortalLoadError, PortalLoading, PortalLoginRequired } from './components/portal-states';

type Phase = 'loading' | 'ready' | 'error' | 'unauthenticated';
type Banner = { kind: 'success' | 'error'; text: string } | null;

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
    // Shape-guard before dereferencing: a malformed payload (missing
    // project/client_name) must surface as an error state, never a throw.
    const proj = (res.data as { project?: { client_name?: unknown } }).project;
    if (!proj || typeof proj.client_name !== 'string') {
      setDetail(null);
      setDetailError('Project की जानकारी लोड नहीं हो पाई।');
      return;
    }
    setDetail(res.data);
    setAnnouncement(`${proj.client_name} की जानकारी लोड हो गई।`);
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
    const list = Array.isArray(res.data.projects) ? res.data.projects : [];
    setProjects(list);
    setPhase('ready');
    const keep = keepSelection ? selectedIdRef.current : null;
    const next = list.find((p) => p.id === keep) ?? list[0] ?? null;
    if (next?.id !== selectedIdRef.current) {
      // Programmatic selection change: the old project's GitHub-connect state
      // must not leak onto the new one.
      connectReq.current++;
      setConnecting(false);
      setConnectError('');
    }
    selectProject(next?.id ?? null);
    // Fire-and-forget: the list paint must not wait for the detail round-trip.
    if (next) void loadDetail(next.id);
    else {
      // Cancel an in-flight detail load: a removed project must not resurrect.
      detailReq.current++;
      setDetailLoading(false);
      setDetail(null);
      setDetailError('');
    }
  }, [loadDetail, selectProject]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const gh = params.get('github');
    const bannerFromUrl: Banner = gh === 'connected'
      ? { kind: 'success', text: '✅ GitHub सफलतापूर्वक connect हो गया।' }
      : gh === 'error'
        ? { kind: 'error', text: '⚠️ GitHub connect पूरा नहीं हुआ — कृपया फिर प्रयास करें।' }
        : null;
    // Read the URL after hydration; defer the state update to avoid an effect
    // render cascade while preserving the one-time OAuth result notice.
    const bootstrapTimer = window.setTimeout(() => {
      if (bannerFromUrl) setBanner(bannerFromUrl);
      void loadProjects(false);
    }, 0);
    if (gh) {
      // Clear the spoofable result param so a refresh/share can't keep
      // showing a state this page did not verify.
      params.delete('github');
      const qs = params.toString();
      window.history.replaceState(null, '', qs ? `${window.location.pathname}?${qs}` : window.location.pathname);
    }
    return () => {
      window.clearTimeout(bootstrapTimer);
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
      if (reqId !== connectReq.current || projectId !== selectedIdRef.current) return;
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

      {phase === 'loading' && <PortalLoading />}
      {phase === 'unauthenticated' && <PortalLoginRequired />}
      {phase === 'error' && <PortalLoadError message={listError} onRetry={() => void loadProjects(true)} />}
      {phase === 'ready' && projects.length === 0 && <PortalEmpty error={listError} />}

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
          <ProjectList projects={projects} selectedId={selectedId} onSelect={selectAndLoad} />

          <ProjectDetailPanel
            detail={detail}
            loading={detailLoading}
            error={detailError}
            connecting={connecting}
            connectError={connectError}
            onRetry={() => selectedId && void loadDetail(selectedId)}
            onConnect={(projectId) => void connectGithub(projectId)}
          />
        </div>
      )}

      <p className="sr-only" role="status" aria-live="polite">{announcement}</p>

      <footer className="mt-14 border-t border-line pt-5 text-center text-[11px] text-mist-400">
        NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED · CIN: U62011MP2026OPC087708 · info@navasanganakah.com
      </footer>
    </main>
  );
}
