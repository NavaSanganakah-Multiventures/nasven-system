'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal (client.nasven.com) — the client sees ONLY their own org's
 * project: process timeline, GitHub connection status, and scrape reports.
 * Auth comes from the shared .nasven.com SSO cookie (account.nasven.com);
 * every API call is org-scoped by the JWT on the server.
 */

import { useCallback, useEffect, useState } from 'react';
import { Github, Globe, Loader2, Lock, RefreshCw, FolderKanban } from 'lucide-react';

const API_BASE = (process.env.NEXT_PUBLIC_API_BASE ?? 'https://api.nasven.com').replace(/\/+$/, '');

interface Project {
  id: string;
  client_name: string;
  website_url?: string | null;
  github_repo?: string | null;
  status: string;
  created_at?: string;
}
interface ProjectEvent { id: string; title: string; detail?: string | null; created_at?: string }
interface GithubConn { id: string; github_login: string; repo_full_name?: string | null; status: string; connected_at?: string }
interface ScrapeJob {
  id: string; target_url: string; status: string;
  result_summary?: Record<string, unknown> | null; error?: string | null; created_at?: string;
}
interface Detail { project: Project; events: ProjectEvent[]; githubConnections: GithubConn[]; scrapeJobs: ScrapeJob[] }

const STAGES = [
  { id: 'intake', label: 'प्राप्त' },
  { id: 'scraping', label: 'स्क्रैपिंग' },
  { id: 'design', label: 'डिज़ाइन' },
  { id: 'development', label: 'डेवलपमेंट' },
  { id: 'review', label: 'समीक्षा' },
  { id: 'live', label: 'लाइव' },
] as const;

async function apiGet(path: string): Promise<{ status: number; json: any }> {
  const res = await fetch(`${API_BASE}${path}`, { credentials: 'include' });
  const json = await res.json().catch(() => null);
  return { status: res.status, json };
}

export default function ClientPortalPage() {
  const [loading, setLoading] = useState(true);
  const [unauthenticated, setUnauthenticated] = useState(false);
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [banner, setBanner] = useState('');
  const [connectError, setConnectError] = useState('');

  const loadDetail = useCallback(async (id: string) => {
    const { status, json } = await apiGet(`/api/v1/client-work/portal/projects/${encodeURIComponent(id)}`);
    // Never keep showing the previous project's data after a failed load.
    if (status === 200 && json?.data) setDetail(json.data as Detail);
    else setDetail(null);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    const { status, json } = await apiGet('/api/v1/client-work/portal/projects');
    if (status === 401) {
      setUnauthenticated(true);
      setLoading(false);
      return;
    }
    const list = (json?.data?.projects ?? []) as Project[];
    setProjects(list);
    setLoading(false);
    if (list[0]) {
      setSelectedId(list[0].id);
      await loadDetail(list[0].id);
    }
  }, [loadDetail]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const gh = params.get('github');
    if (gh === 'connected') setBanner('✅ GitHub सफलतापूर्वक connect हो गया।');
    if (gh === 'error') setBanner('⚠️ GitHub connect पूरा नहीं हुआ — कृपया फिर प्रयास करें।');
    if (gh) {
      // Clear the spoofable result param so a refresh/share can't keep
      // showing a state this page did not verify.
      params.delete('github');
      const qs = params.toString();
      window.history.replaceState(null, '', qs ? `${window.location.pathname}?${qs}` : window.location.pathname);
    }
    load();
  }, [load]);

  const connectGithub = async (projectId: string) => {
    setConnectError('');
    const connectUrl = `${API_BASE}/api/v1/client-work/portal/github/connect?projectId=${encodeURIComponent(projectId)}`;
    try {
      // Cross-origin redirect via fetch(manual) surfaces as opaqueredirect;
      // follow it by navigating the tab. A JSON error (e.g. not configured)
      // is shown inline instead of dumping raw JSON on the page.
      const res = await fetch(connectUrl, { credentials: 'include', redirect: 'manual' });
      if (res.type === 'opaqueredirect') {
        window.location.href = connectUrl;
        return;
      }
      const json = await res.json().catch(() => null);
      setConnectError(json?.error?.message ?? 'GitHub connect अभी उपलब्ध नहीं है।');
    } catch {
      setConnectError('GitHub connect अभी उपलब्ध नहीं है।');
    }
  };

  const loginHref = `https://account.nasven.com/login?return_to=${encodeURIComponent('https://client.nasven.com/')}`;
  const stageIdx = detail ? STAGES.findIndex((s) => s.id === detail.project.status) : -1;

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
          onClick={load}
          className="inline-flex items-center gap-2 rounded-xl border border-saffron-500/30 bg-saffron-500/10 px-3.5 py-2 text-xs font-semibold text-saffron-300 transition hover:bg-saffron-500/20"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </header>

      {banner && (
        <p className="mt-6 rounded-xl border border-signal-500/30 bg-signal-500/10 px-4 py-3 text-sm text-signal-300" role="status">
          {banner}
        </p>
      )}

      {loading && (
        <p className="mt-12 flex items-center gap-2 text-sm text-mist-400">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading your projects…
        </p>
      )}

      {!loading && unauthenticated && (
        <section className="mt-12 rounded-2xl border border-white/10 bg-ink-900/70 p-8 text-center">
          <Lock className="mx-auto h-8 w-8 text-saffron-400" />
          <h2 className="mt-3 text-lg font-semibold text-mist-100">लॉगिन आवश्यक है</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-mist-400">
            Portal देखने के लिए अपने NASVEN account से login करें। Login के बाद आप इसी page पर वापस आ जाएँगे।
          </p>
          <a
            href={loginHref}
            className="mt-5 inline-block rounded-xl bg-saffron-500 px-5 py-2.5 text-sm font-semibold text-black transition hover:bg-saffron-400"
          >
            NASVEN Account से Login करें
          </a>
        </section>
      )}

      {!loading && !unauthenticated && projects.length === 0 && (
        <section className="mt-12 rounded-2xl border border-white/10 bg-ink-900/70 p-8 text-center">
          <FolderKanban className="mx-auto h-8 w-8 text-saffron-400" />
          <h2 className="mt-3 text-lg font-semibold text-mist-100">अभी कोई project नहीं मिला</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-mist-400">
            जब आपका project शुरू होगा, उसकी स्थिति यहाँ दिखेगी। किसी सवाल के लिए हमसे संपर्क करें: info@navasanganakah.com
          </p>
        </section>
      )}

      {!loading && !unauthenticated && projects.length > 0 && (
        <div className="mt-8 grid grid-cols-1 gap-5 lg:grid-cols-[320px_1fr]">
          {/* Project list */}
          <div className="space-y-3">
            {projects.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => { setSelectedId(p.id); loadDetail(p.id); }}
                className={`w-full rounded-2xl border p-4 text-left transition ${selectedId === p.id ? 'border-saffron-500/50 bg-saffron-500/10' : 'border-white/10 bg-ink-900/70 hover:border-white/25'}`}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-mist-100">{p.client_name}</span>
                  <span className="rounded-full bg-saffron-500/20 px-2 py-0.5 text-[10px] font-semibold text-saffron-300">{p.status}</span>
                </span>
                {p.website_url && (
                  <span className="mt-1 flex items-center gap-1.5 text-[11px] text-mist-400">
                    <Globe className="h-3 w-3" /> {p.website_url}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* Detail */}
          {detail && (
            <div className="space-y-5">
              {/* Stepper */}
              {stageIdx >= 0 && (
                <ol className="flex flex-wrap items-center gap-1.5" aria-label="Project process">
                  {STAGES.map((s, i) => (
                    <li key={s.id} className="flex items-center gap-1.5">
                      <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${i <= stageIdx ? 'bg-saffron-500 text-black' : 'bg-white/5 text-mist-400'}`}>
                        {s.label}
                      </span>
                      {i < STAGES.length - 1 && <span className="h-px w-3 bg-white/15" aria-hidden="true" />}
                    </li>
                  ))}
                </ol>
              )}

              {/* GitHub */}
              <section className="rounded-2xl border border-white/10 bg-ink-900/70 p-5">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-mist-100">
                  <Github className="h-4 w-4 text-saffron-400" /> GitHub Connection
                </h2>
                {detail.githubConnections.length === 0 ? (
                  <p className="mt-2 text-sm text-mist-400">अभी GitHub connect नहीं हुआ है।</p>
                ) : (
                  detail.githubConnections.map((g) => (
                    <p key={g.id} className="mt-2 text-sm text-mist-300">
                      <span className="font-semibold text-mist-100">@{g.github_login}</span>
                      {g.repo_full_name ? ` · ${g.repo_full_name}` : ''}
                      {' · '}
                      <span className="text-saffron-300">{g.status === 'connected' ? 'Connected ✓' : 'Recorded'}</span>
                    </p>
                  ))
                )}
                <button
                  type="button"
                  onClick={() => connectGithub(detail.project.id)}
                  className="mt-4 inline-flex items-center gap-2 rounded-xl bg-saffron-500 px-4 py-2 text-sm font-semibold text-black transition hover:bg-saffron-400"
                >
                  <Github className="h-4 w-4" /> {detail.githubConnections.length ? 'GitHub फिर से Connect करें' : 'GitHub Connect करें'}
                </button>
                {connectError && <p className="mt-2 text-xs text-alert-400" role="alert">{connectError}</p>}
              </section>

              {/* Timeline */}
              <section className="rounded-2xl border border-white/10 bg-ink-900/70 p-5">
                <h2 className="text-sm font-semibold text-mist-100">Process Timeline</h2>
                {detail.events.length === 0 && <p className="mt-2 text-sm text-mist-400">अभी कोई update नहीं है।</p>}
                <ul className="mt-3 space-y-2.5">
                  {detail.events.map((e) => (
                    <li key={e.id} className="border-l-2 border-saffron-500/40 pl-3">
                      <p className="text-sm text-mist-100">{e.title}</p>
                      {e.detail && <p className="text-xs text-mist-400">{e.detail}</p>}
                      {e.created_at && <p className="text-[10px] text-mist-400/70">{new Date(e.created_at).toLocaleString('hi-IN')}</p>}
                    </li>
                  ))}
                </ul>
              </section>

              {/* Scrape jobs */}
              <section className="rounded-2xl border border-white/10 bg-ink-900/70 p-5">
                <h2 className="text-sm font-semibold text-mist-100">Website Scan Reports</h2>
                {detail.scrapeJobs.length === 0 && <p className="mt-2 text-sm text-mist-400">अभी कोई scan report नहीं है।</p>}
                <ul className="mt-3 space-y-2">
                  {detail.scrapeJobs.map((j) => (
                    <li key={j.id} className="rounded-xl border border-white/10 bg-ink-950/60 px-3 py-2 text-xs text-mist-300">
                      <span className="text-mist-100">{j.target_url}</span>
                      {' · '}
                      <span className="font-semibold text-saffron-300">{j.status}</span>
                      {j.result_summary && (
                        <span className="text-mist-400">
                          {' '}· content {String(j.result_summary.markdownChars ?? '—')} chars · links {String(j.result_summary.internalLinks ?? 0)}/{String(j.result_summary.externalLinks ?? 0)}
                        </span>
                      )}
                      {j.error && <span className="text-alert-400"> · {j.error}</span>}
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          )}
        </div>
      )}

      <footer className="mt-14 border-t border-white/10 pt-5 text-center text-[11px] text-mist-400">
        NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED · CIN: U62011MP2026OPC087708 · info@navasanganakah.com
      </footer>
    </main>
  );
}
