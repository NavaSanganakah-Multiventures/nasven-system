'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Central Admin — Client Projects. Superadmin-only backend routes.
 * Create client projects, drive the process timeline, record GitHub
 * connections, and run internal scrape jobs per client.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw, Users, Github, Globe, Plus } from 'lucide-react';
import {
  clientWorkAdminApi,
  type ClientProject,
  type ClientProjectDetail,
} from '@/lib/client-work-api';

const STATUSES = ['intake', 'scraping', 'design', 'development', 'review', 'live', 'paused', 'archived'] as const;

const inputCls =
  'w-full rounded-lg border border-line-strong bg-surface/60 px-3 py-2 text-sm text-foreground outline-none focus:border-amber-500';

export function ClientsView({ token }: { token: string | null }) {
  const [projects, setProjects] = useState<ClientProject[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<ClientProjectDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // create form
  const [orgId, setOrgId] = useState('');
  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [githubRepo, setGithubRepo] = useState('');

  // event / github forms
  const [eventTitle, setEventTitle] = useState('');
  const [eventDetail, setEventDetail] = useState('');
  const [ghLogin, setGhLogin] = useState('');
  const [ghRepo, setGhRepo] = useState('');
  const [scrapeUrl, setScrapeUrl] = useState('');

  const latestDetailId = useRef<string | null>(null);

  const loadProjects = useCallback(async (isCancelled?: () => boolean) => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const res = await clientWorkAdminApi.listProjects(token);
      if (isCancelled?.()) return;
      if (res.success && res.data) setProjects(res.data.projects);
      else setError(typeof res.error === 'object' ? (res.error?.message ?? 'Projects load failed') : 'Projects load failed');
    } catch {
      if (isCancelled?.()) return;
      setError('Projects load failed (network)');
    } finally {
      if (!isCancelled?.()) setLoading(false);
    }
  }, [token]);

  const loadDetail = useCallback(
    async (id: string, isCancelled?: () => boolean) => {
      if (!token) return;
      latestDetailId.current = id;
      try {
        const res = await clientWorkAdminApi.getProject(token, id);
        // Ignore stale responses: the user may have switched projects or unmounted
        // while this request was in flight — never render another project's data.
        if (isCancelled?.() || latestDetailId.current !== id) return;
        if (res.success && res.data) {
          setError('');
          setDetail(res.data);
          setScrapeUrl(res.data.project.website_url ?? '');
          setGhRepo(res.data.project.github_repo ?? '');
        } else {
          // A failed load must not leave the previous project's detail on screen.
          setDetail(null);
          setError(
            typeof res.error === 'object'
              ? ((res.error as { message?: string } | undefined)?.message ?? 'Project details load failed')
              : 'Project details load failed'
          );
        }
      } catch {
        if (!isCancelled?.() && latestDetailId.current === id) {
          setDetail(null);
          setError('Project details load failed (network)');
        }
      }
    },
    [token]
  );

  const selectProject = (id: string) => {
    if (id === selectedId) return;
    // Clear the previous project immediately: while the new one loads, its
    // forms must not stay actionable and target the newly selected project.
    latestDetailId.current = null;
    setDetail(null);
    setError('');
    setSelectedId(id);
  };

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) void loadProjects(() => cancelled);
    });
    return () => {
      cancelled = true;
    };
  }, [loadProjects]);

  useEffect(() => {
    if (!selectedId) return;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) void loadDetail(selectedId, () => cancelled);
    });
    return () => {
      cancelled = true;
    };
  }, [selectedId, loadDetail]);

  const createProject = async () => {
    if (!token || !orgId.trim() || !clientName.trim()) return;
    const res = await clientWorkAdminApi.createProject(token, {
      orgId: orgId.trim(),
      clientName: clientName.trim(),
      clientEmail: clientEmail.trim() || null,
      websiteUrl: websiteUrl.trim() || null,
      githubRepo: githubRepo.trim() || null,
    });
    if (res.success && res.data) {
      setOrgId(''); setClientName(''); setClientEmail(''); setWebsiteUrl(''); setGithubRepo('');
      await loadProjects();
      selectProject(res.data.project.id);
    } else {
      setError(typeof res.error === 'object' ? (res.error?.message ?? 'Create failed') : 'Create failed');
    }
  };

  const errText = (res: { error?: unknown }) =>
    typeof res.error === 'object' && res.error !== null
      ? ((res.error as { message?: string }).message ?? 'Request failed')
      : 'Request failed';

  const changeStatus = async (status: string) => {
    if (!token || !selectedId) return;
    try {
      const res = await clientWorkAdminApi.patchProject(token, selectedId, { status });
      if (!res.success) { setError(errText(res)); return; }
    } catch { setError('Status update failed (network)'); return; }
    await loadProjects();
    await loadDetail(selectedId);
  };

  const submitEvent = async () => {
    if (!token || !selectedId || !eventTitle.trim()) return;
    try {
      const res = await clientWorkAdminApi.addEvent(token, selectedId, { title: eventTitle.trim(), detail: eventDetail.trim() || undefined });
      if (!res.success) { setError(errText(res)); return; }
    } catch { setError('Event add failed (network)'); return; }
    setEventTitle('');
    setEventDetail('');
    await loadDetail(selectedId);
  };

  const submitGithub = async () => {
    if (!token || !selectedId || !ghLogin.trim()) return;
    try {
      const res = await clientWorkAdminApi.recordGithub(token, selectedId, {
        githubLogin: ghLogin.trim(),
        repoFullName: ghRepo.trim() || undefined,
      });
      if (!res.success) { setError(errText(res)); return; }
    } catch { setError('GitHub record failed (network)'); return; }
    setGhLogin('');
    await loadDetail(selectedId);
  };

  const runScrape = async () => {
    if (!token || !selectedId) return;
    setLoading(true);
    try {
      const res = await clientWorkAdminApi.createScrapeJob(token, selectedId, scrapeUrl.trim() || undefined);
      if (!res.success) { setError(errText(res)); return; }
    } catch {
      setError('Scrape job failed (network)');
      return;
    } finally {
      setLoading(false);
    }
    await loadDetail(selectedId);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-2xl bg-surface border border-amber-500/20 shadow-xl">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="px-2.5 py-0.5 rounded text-[11px] font-bold font-mono tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/30">
              CLIENT WORK
            </span>
            <h2 className="text-xl font-bold text-foreground font-serif flex items-center gap-2">
              <Users className="h-5 w-5 text-amber-400" /> Client Projects
            </h2>
          </div>
          <p className="text-xs text-muted mt-1">
            Central client management — project process, GitHub connections, scrape jobs. Clients see their own portal at client.nasven.com.
          </p>
        </div>
        <button
          onClick={() => void loadProjects()}
          disabled={loading}
          className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 transition cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {error && <p className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300" role="alert">{error}</p>}

      {/* Create project */}
      <div className="rounded-2xl border border-line bg-surface/40 p-5 space-y-3">
        <h3 className="text-sm font-semibold text-white flex items-center gap-2"><Plus className="h-4 w-4 text-amber-400" /> New Client Project</h3>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <label className="block">
            <span className="mb-1 block text-xs text-muted">Organization ID (Tenants tab से लें)</span>
            <input aria-label="Organization ID" className={inputCls} value={orgId} onChange={(e) => setOrgId(e.target.value)} placeholder="org uuid" />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-muted">Client Name *</span>
            <input aria-label="Client Name" className={inputCls} value={clientName} onChange={(e) => setClientName(e.target.value)} placeholder="Acme Traders" />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-muted">Client Email</span>
            <input aria-label="Client Email" className={inputCls} value={clientEmail} onChange={(e) => setClientEmail(e.target.value)} placeholder="owner@example.com" />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-muted">Website URL</span>
            <input aria-label="Website URL" className={inputCls} value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)} placeholder="https://client-site.example" />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-muted">GitHub Repo (owner/repo)</span>
            <input aria-label="GitHub Repo" className={inputCls} value={githubRepo} onChange={(e) => setGithubRepo(e.target.value)} placeholder="acme/site" />
          </label>
        </div>
        <button type="button" onClick={createProject} className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-black hover:bg-amber-400">
          Create Project
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Project list */}
        <div className="rounded-2xl border border-line bg-surface/40 p-5 space-y-3">
          <h3 className="text-sm font-semibold text-white">Projects ({projects.length})</h3>
          {projects.length === 0 && <p className="text-xs text-muted">No client projects yet.</p>}
          {projects.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => selectProject(p.id)}
              aria-pressed={selectedId === p.id}
              className={`w-full rounded-xl border p-3 text-left transition ${selectedId === p.id ? 'border-amber-500/50 bg-amber-500/10' : 'border-line bg-background/40 hover:border-text-soft'}`}
            >
              <span className="flex items-center justify-between">
                <span className="text-sm font-semibold text-white">{p.client_name}</span>
                <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-300">{p.status}</span>
              </span>
              <span className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-muted">
                {p.website_url && <span className="inline-flex items-center gap-1"><Globe className="h-3 w-3" />{p.website_url}</span>}
                {p.github_repo && <span className="inline-flex items-center gap-1"><Github className="h-3 w-3" />{p.github_repo}</span>}
              </span>
            </button>
          ))}
        </div>

        {/* Detail */}
        <div className="rounded-2xl border border-line bg-background/60 p-5 space-y-5">
          {!detail && <p className="text-xs text-muted">Select a project to manage its process.</p>}
          {detail && (
            <>
              <div>
                <p className="text-base font-semibold text-white">{detail.project.client_name}</p>
                <label className="mt-2 block">
                  <span className="mb-1 block text-xs text-muted">Process Status</span>
                  <select aria-label="Process Status" className={inputCls} value={detail.project.status} onChange={(e) => changeStatus(e.target.value)}>
                    {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </label>
              </div>

              <div>
                <p className="text-xs font-semibold text-text-soft">GitHub Connections</p>
                {detail.githubConnections.length === 0 && <p className="text-[11px] text-muted">Not connected yet.</p>}
                {detail.githubConnections.map((g) => (
                  <p key={g.id} className="text-[11px] text-muted">
                    @{g.github_login}{g.repo_full_name ? ` · ${g.repo_full_name}` : ''} · <span className="text-amber-300">{g.status}</span>
                  </p>
                ))}
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <input aria-label="GitHub Login" className={inputCls} value={ghLogin} onChange={(e) => setGhLogin(e.target.value)} placeholder="github-username" />
                  <input aria-label="GitHub Repo Full Name" className={inputCls} value={ghRepo} onChange={(e) => setGhRepo(e.target.value)} placeholder="owner/repo" />
                </div>
                <button type="button" onClick={submitGithub} className="mt-2 rounded-lg border border-line-strong px-3 py-1.5 text-xs font-semibold text-amber-300 hover:border-amber-400">
                  Record GitHub Connection
                </button>
              </div>

              <div>
                <p className="text-xs font-semibold text-text-soft">Scrape Jobs</p>
                {detail.scrapeJobs.length === 0 && <p className="text-[11px] text-muted">No scrape jobs yet.</p>}
                {detail.scrapeJobs.slice(0, 5).map((j) => (
                  <p key={j.id} className="text-[11px] text-muted">
                    {j.target_url} · <span className="text-amber-300">{j.status}</span>
                    {j.result_summary ? ` · ${JSON.stringify(j.result_summary).slice(0, 140)}` : ''}
                    {j.error ? ` · ${j.error}` : ''}
                  </p>
                ))}
                <div className="mt-2 flex gap-2">
                  <input aria-label="Scrape Target URL" className={inputCls} value={scrapeUrl} onChange={(e) => setScrapeUrl(e.target.value)} placeholder="https://client-site.example" />
                  <button type="button" onClick={runScrape} disabled={loading} className="shrink-0 rounded-lg bg-amber-500 px-3 py-2 text-xs font-semibold text-black hover:bg-amber-400">
                    Run Scrape
                  </button>
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold text-text-soft">Process Timeline</p>
                {detail.events.length === 0 && <p className="text-[11px] text-muted">No events yet.</p>}
                {detail.events.slice(0, 10).map((e) => (
                  <p key={e.id} className="text-[11px] text-muted">
                    <span className="text-foreground">{e.title}</span>{e.detail ? ` — ${e.detail}` : ''}
                  </p>
                ))}
                <div className="mt-2 space-y-2">
                  <input aria-label="Event Title" className={inputCls} value={eventTitle} onChange={(e) => setEventTitle(e.target.value)} placeholder="Event title (e.g. Design shared)" />
                  <input aria-label="Event Detail" className={inputCls} value={eventDetail} onChange={(e) => setEventDetail(e.target.value)} placeholder="Detail (optional)" />
                  <button type="button" onClick={submitEvent} className="rounded-lg border border-line-strong px-3 py-1.5 text-xs font-semibold text-amber-300 hover:border-amber-400">
                    Add Timeline Event
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
