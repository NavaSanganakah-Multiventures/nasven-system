'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Newspaper,
  RefreshCw,
  FileText,
  Users,
  FolderTree,
  Settings2,
  MenuSquare,
  ScrollText,
  Palette,
  ExternalLink,
  Trash2,
  Plus,
  ShieldAlert,
  Wrench,
} from 'lucide-react';
import {
  vartalekhAdminApi,
  VartalekhStats,
  VartalekhPostRow,
  VartalekhCategory,
  VartalekhUser,
  VartalekhSettings,
  VartalekhNavigationItem,
  VartalekhLog,
  VartalekhArtistApplication,
} from '@/lib/vartalekh-admin-api';

const POST_STATUSES = ['Draft', 'Pending Review', 'Published', 'Rejected'];
const PROFILE_ROLES = ['Admin', 'Editor', 'Author', 'Artist', 'Subscriber'];
const VARTALEKH_SITE = 'https://vartalekh.in';

type SubTab = 'overview' | 'posts' | 'categories' | 'users' | 'artists' | 'settings' | 'navigation' | 'logs';

const SUB_TABS: Array<{ id: SubTab; label: string; icon: React.ElementType }> = [
  { id: 'overview', label: 'सारांश', icon: Newspaper },
  { id: 'posts', label: 'लेख (Posts)', icon: FileText },
  { id: 'categories', label: 'श्रेणियाँ', icon: FolderTree },
  { id: 'users', label: 'उपयोगकर्ता', icon: Users },
  { id: 'artists', label: 'Artist आवेदन', icon: Palette },
  { id: 'settings', label: 'Site Settings', icon: Settings2 },
  { id: 'navigation', label: 'Navigation', icon: MenuSquare },
  { id: 'logs', label: 'Logs', icon: ScrollText },
];

interface Props {
  token: string | null;
}

const panelCls = 'p-6 rounded-2xl bg-[#090d1a] border border-slate-800 shadow-xl';
const inputCls =
  'px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200 outline-none focus:border-amber-500/60';
const labelCls = 'text-[11px] font-mono tracking-wider text-slate-400 uppercase';

function fmtDate(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function VartalekhManagementView({ token }: Props) {
  const [subTab, setSubTab] = useState<SubTab>('overview');
  const [loading, setLoading] = useState(false);
  const [forbidden, setForbidden] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [stats, setStats] = useState<VartalekhStats | null>(null);
  const [posts, setPosts] = useState<VartalekhPostRow[]>([]);
  const [postStatusFilter, setPostStatusFilter] = useState('ALL');
  const [postQuery, setPostQuery] = useState('');
  const [categories, setCategories] = useState<VartalekhCategory[]>([]);
  const [newCategory, setNewCategory] = useState({ name: '', slug: '', description: '' });
  const [users, setUsers] = useState<VartalekhUser[]>([]);
  const [artists, setArtists] = useState<VartalekhArtistApplication[]>([]);
  const [settings, setSettings] = useState<VartalekhSettings | null>(null);
  const [settingsForm, setSettingsForm] = useState({ site_title: '', site_description: '', site_logo: '', contact_email: '', social_links: '' });
  const [navigation, setNavigation] = useState<VartalekhNavigationItem[]>([]);
  const [newNav, setNewNav] = useState({ label: '', url: '', priority: '1', location: 'header' });
  const [logs, setLogs] = useState<VartalekhLog[]>([]);

  const noteResult = useCallback((ok: boolean, status: number, message?: string) => {
    if (ok) {
      setError(null);
      return true;
    }
    if (status === 403) setForbidden(true);
    else setError(message || `त्रुटि (HTTP ${status})`);
    return false;
  }, []);

  const loadAll = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    const [statsRes, postsRes, catsRes, usersRes, artistsRes, settingsRes, navRes, logsRes] = await Promise.all([
      vartalekhAdminApi.getStats(token),
      vartalekhAdminApi.listPosts(token, postStatusFilter, postQuery || undefined),
      vartalekhAdminApi.listCategories(token),
      vartalekhAdminApi.listUsers(token),
      vartalekhAdminApi.listArtistApplications(token),
      vartalekhAdminApi.getSettings(token),
      vartalekhAdminApi.listNavigation(token),
      vartalekhAdminApi.listLogs(token),
    ]);
    if (statsRes.success && statsRes.data) setStats(statsRes.data);
    if (postsRes.success && Array.isArray(postsRes.data)) setPosts(postsRes.data);
    if (catsRes.success && Array.isArray(catsRes.data)) setCategories(catsRes.data);
    if (usersRes.success && Array.isArray(usersRes.data)) setUsers(usersRes.data);
    if (artistsRes.success && Array.isArray(artistsRes.data)) setArtists(artistsRes.data);
    if (settingsRes.success && settingsRes.data) {
      setSettings(settingsRes.data);
      setSettingsForm({
        site_title: settingsRes.data.site_title || '',
        site_description: settingsRes.data.site_description || '',
        site_logo: settingsRes.data.site_logo || '',
        contact_email: settingsRes.data.contact_email || '',
        social_links: settingsRes.data.social_links || '',
      });
    }
    if (navRes.success && Array.isArray(navRes.data)) setNavigation(navRes.data);
    if (logsRes.success && Array.isArray(logsRes.data)) setLogs(logsRes.data);
    const firstFail = [statsRes, postsRes, usersRes, settingsRes].find((r) => !r.success);
    if (firstFail) noteResult(false, firstFail.status, firstFail.message);
    else setForbidden(false);
    setLoading(false);
  }, [token, postStatusFilter, postQuery, noteResult]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const reloadPosts = async () => {
    if (!token) return;
    const res = await vartalekhAdminApi.listPosts(token, postStatusFilter, postQuery || undefined);
    if (noteResult(res.success, res.status, res.message) && Array.isArray(res.data)) setPosts(res.data);
  };

  const handlePostStatus = async (id: string, status: string) => {
    if (!token) return;
    const res = await vartalekhAdminApi.updatePostStatus(token, id, status);
    if (noteResult(res.success, res.status, res.message)) {
      setPosts((prev) => prev.map((p) => (p.id === id ? { ...p, status } : p)));
    }
  };

  const handleFixSlug = async (id: string) => {
    if (!token) return;
    const res = await vartalekhAdminApi.fixPostSlug(token, id);
    if (noteResult(res.success, res.status, res.message)) await reloadPosts();
  };

  const handleCreateCategory = async () => {
    if (!token || !newCategory.name.trim()) return;
    const res = await vartalekhAdminApi.createCategory(token, {
      name: newCategory.name.trim(),
      slug: newCategory.slug.trim() || undefined,
      description: newCategory.description.trim() || null,
    });
    if (noteResult(res.success, res.status, res.message)) {
      setNewCategory({ name: '', slug: '', description: '' });
      await loadAll();
    }
  };

  const handleDeleteCategory = async (id: string, name: string) => {
    if (!token || !confirm(`श्रेणी "${name}" हटाएँ? इससे जुड़े लेखों पर असर पड़ सकता है।`)) return;
    const res = await vartalekhAdminApi.deleteCategory(token, id);
    if (noteResult(res.success, res.status, res.message)) await loadAll();
  };

  const handleUserRole = async (id: string, role: string) => {
    if (!token) return;
    const res = await vartalekhAdminApi.updateUserRole(token, id, role);
    if (noteResult(res.success, res.status, res.message)) {
      setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, role } : u)));
    }
  };

  const handleArtistDecision = async (id: string, action: 'approve' | 'reject') => {
    if (!token) return;
    const res = await vartalekhAdminApi.decideArtistApplication(token, id, action);
    if (noteResult(res.success, res.status, res.message)) await loadAll();
  };

  const handleSaveSettings = async () => {
    if (!token) return;
    const res = await vartalekhAdminApi.updateSettings(token, { ...settingsForm });
    if (noteResult(res.success, res.status, res.message)) await loadAll();
  };

  const handleCreateNav = async () => {
    if (!token || !newNav.label.trim() || !newNav.url.trim()) return;
    const res = await vartalekhAdminApi.createNavigationItem(token, {
      label: newNav.label.trim(),
      url: newNav.url.trim(),
      priority: Number(newNav.priority) || 1,
      location: newNav.location,
    });
    if (noteResult(res.success, res.status, res.message)) {
      setNewNav({ label: '', url: '', priority: '1', location: 'header' });
      await loadAll();
    }
  };

  const handleDeleteNav = async (id: string, label: string) => {
    if (!token || !confirm(`Navigation item "${label}" हटाएँ?`)) return;
    const res = await vartalekhAdminApi.deleteNavigationItem(token, id);
    if (noteResult(res.success, res.status, res.message)) await loadAll();
  };

  if (forbidden) {
    return (
      <div className={`${panelCls} border-red-500/40`}>
        <div className="flex items-start gap-3">
          <ShieldAlert className="w-6 h-6 text-red-400 shrink-0 mt-0.5" />
          <div>
            <h2 className="text-base font-bold text-slate-100">VartaLekh admin पहुँच अस्वीकृत</h2>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">
              VartaLekh के admin endpoints के लिए <b>verified superadmin</b> account चाहिए (token का isSuperAdmin claim
              और database में <code>users.is_superadmin</code> दोनों)। वर्तमान session इनमें से किसी एक पर खरा नहीं उतर
              रहा है। सुनिश्चित करें कि आप superadmin account (<code>dheetantra@nasven.com</code>) से login हैं।
            </p>
            <button
              onClick={loadAll}
              className="mt-4 flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> पुनः प्रयास करें
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-6 rounded-2xl bg-[#090d1a] border border-slate-800 shadow-xl">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="px-2.5 py-0.5 rounded text-[11px] font-bold font-mono tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/30">
              VARTALEKH.IN
            </span>
            <h2 className="text-xl font-bold text-slate-100 font-serif">VartaLekh प्रबंधन केंद्र</h2>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            लेख, श्रेणियाँ, उपयोगकर्ता, artist आवेदन, site settings व navigation — सब यहीं से। AI लेख generation{' '}
            <a className="text-amber-300 underline" href="https://vartalekh.in/dashboard/write" target="_blank" rel="noreferrer">
              VartaLekh Write
            </a>{' '}
            में होता है।
          </p>
        </div>
        <button
          onClick={loadAll}
          disabled={loading}
          className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 transition cursor-pointer disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>रिफ्रेश</span>
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/40 text-xs text-red-300">{error}</div>
      )}

      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-2">
        {SUB_TABS.map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium border transition cursor-pointer ${
                active
                  ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                  : 'bg-[#090d1a] text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${active ? 'text-amber-400' : 'text-slate-500'}`} />
              {t.label}
            </button>
          );
        })}
      </div>

      {subTab === 'overview' && (
        <div className={panelCls}>
          {!stats ? (
            <p className="text-xs text-slate-400">{loading ? 'लोड हो रहा है…' : 'आँकड़े उपलब्ध नहीं हैं।'}</p>
          ) : (
            <>
              <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                {[
                  { label: 'कुल लेख', value: stats.totalPosts },
                  { label: 'Pending Review', value: stats.pendingReviews },
                  { label: 'कुल उपयोगकर्ता', value: stats.totalUsers },
                  { label: 'श्रेणियाँ', value: stats.totalCategories },
                  { label: 'Artist आवेदन (pending)', value: stats.pendingArtistApplications },
                ].map((c) => (
                  <div key={c.label} className="p-4 rounded-xl bg-slate-900/70 border border-slate-800">
                    <p className="text-2xl font-bold text-slate-100">{c.value}</p>
                    <p className="text-[11px] text-slate-400 mt-1">{c.label}</p>
                  </div>
                ))}
              </div>
              <div className="grid md:grid-cols-2 gap-3 mt-4">
                <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-800">
                  <p className={labelCls}>Status अनुसार लेख</p>
                  <div className="mt-2 space-y-1">
                    {stats.posts.map((p) => (
                      <p key={p.status} className="text-xs text-slate-300">
                        {p.status}: <b className="text-slate-100">{p.count}</b>
                      </p>
                    ))}
                    {stats.posts.length === 0 && <p className="text-xs text-slate-500">कोई लेख नहीं</p>}
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-800">
                  <p className={labelCls}>Role अनुसार प्रोफ़ाइल</p>
                  <div className="mt-2 space-y-1">
                    {stats.users.map((u) => (
                      <p key={u.role} className="text-xs text-slate-300">
                        {u.role}: <b className="text-slate-100">{u.count}</b>
                      </p>
                    ))}
                    {stats.users.length === 0 && <p className="text-xs text-slate-500">कोई प्रोफ़ाइल नहीं</p>}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {subTab === 'posts' && (
        <div className={panelCls}>
          <div className="flex flex-wrap items-center gap-2">
            <input
              className={`${inputCls} min-w-[220px]`}
              placeholder="शीर्षक / content खोजें…"
              value={postQuery}
              onChange={(e) => setPostQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && reloadPosts()}
            />
            <select className={inputCls} value={postStatusFilter} onChange={(e) => setPostStatusFilter(e.target.value)}>
              <option value="ALL">सभी status</option>
              {POST_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <button
              onClick={reloadPosts}
              className="px-3 py-2 rounded-lg text-xs font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/40 hover:bg-amber-500/30 cursor-pointer"
            >
              खोजें
            </button>
            <span className="text-[11px] text-slate-500">{posts.length} लेख (superadmin को सभी दिखते हैं)</span>
          </div>
          <div className="mt-4 space-y-2">
            {posts.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center gap-3 p-3 rounded-xl bg-slate-900/70 border border-slate-800">
                <div className="flex-1 min-w-[220px]">
                  <p className="text-sm font-medium text-slate-100">{p.title}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {p.author_name || '—'} · {p.category_name || '—'} · /{p.slug} · {fmtDate(p.published_at || p.updated_at || p.created_at)}
                  </p>
                </div>
                <select
                  className={inputCls}
                  value={p.status}
                  onChange={(e) => handlePostStatus(p.id, e.target.value)}
                  aria-label="लेख status बदलें"
                >
                  {POST_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <button
                  onClick={() => handleFixSlug(p.id)}
                  title="Deterministic slug सुधार (कोई AI call नहीं)"
                  className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-[11px] font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                >
                  <Wrench className="w-3.5 h-3.5" /> Slug ठीक करें
                </button>
                {p.author_handle && p.category_slug && p.slug && (
                  <a
                    href={`${VARTALEKH_SITE}/@${p.author_handle}/${p.category_slug}/${p.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1 px-2.5 py-2 rounded-lg text-[11px] font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> देखें
                  </a>
                )}
              </div>
            ))}
            {posts.length === 0 && !loading && <p className="text-xs text-slate-500">कोई लेख नहीं मिला।</p>}
          </div>
        </div>
      )}

      {subTab === 'categories' && (
        <div className={panelCls}>
          <div className="flex flex-wrap items-end gap-2">
            <div>
              <p className={labelCls}>नाम *</p>
              <input className={inputCls} value={newCategory.name} onChange={(e) => setNewCategory({ ...newCategory, name: e.target.value })} placeholder="जैसे आयुर्वेद" />
            </div>
            <div>
              <p className={labelCls}>Slug (खाली = नाम से)</p>
              <input className={inputCls} value={newCategory.slug} onChange={(e) => setNewCategory({ ...newCategory, slug: e.target.value })} placeholder="ayurveda" />
            </div>
            <div>
              <p className={labelCls}>विवरण</p>
              <input className={inputCls} value={newCategory.description} onChange={(e) => setNewCategory({ ...newCategory, description: e.target.value })} />
            </div>
            <button
              onClick={handleCreateCategory}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/40 hover:bg-amber-500/30 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> श्रेणी जोड़ें
            </button>
          </div>
          <div className="mt-4 space-y-2">
            {categories.map((c) => (
              <div key={c.id} className="flex items-center gap-3 p-3 rounded-xl bg-slate-900/70 border border-slate-800">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-100">{c.name}</p>
                  <p className="text-[11px] text-slate-400">
                    /{c.slug}
                    {c.description ? ` · ${c.description}` : ''}
                  </p>
                </div>
                <button
                  onClick={() => handleDeleteCategory(c.id, c.name)}
                  className="flex items-center gap-1 px-2.5 py-2 rounded-lg text-[11px] font-semibold bg-red-500/15 text-red-300 border border-red-500/30 hover:bg-red-500/25 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" /> हटाएँ
                </button>
              </div>
            ))}
            {categories.length === 0 && !loading && <p className="text-xs text-slate-500">कोई श्रेणी नहीं।</p>}
          </div>
        </div>
      )}

      {subTab === 'users' && (
        <div className={panelCls}>
          <div className="space-y-2">
            {users.map((u) => (
              <div key={u.id} className="flex flex-wrap items-center gap-3 p-3 rounded-xl bg-slate-900/70 border border-slate-800">
                <div className="flex-1 min-w-[200px]">
                  <p className="text-sm font-medium text-slate-100">
                    {u.name || u.email}
                    {u.is_superadmin && (
                      <span className="ml-2 px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40">
                        SUPERADMIN
                      </span>
                    )}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {u.email}
                    {u.username ? ` · @${u.username}` : ''} · {u.is_verified ? 'Verified' : 'Unverified'} · {fmtDate(u.created_at)}
                  </p>
                </div>
                <select className={inputCls} value={u.role} onChange={(e) => handleUserRole(u.id, e.target.value)} aria-label="Role बदलें">
                  {PROFILE_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
            ))}
            {users.length === 0 && !loading && <p className="text-xs text-slate-500">कोई उपयोगकर्ता नहीं।</p>}
          </div>
        </div>
      )}

      {subTab === 'artists' && (
        <div className={panelCls}>
          <div className="space-y-2">
            {artists.map((a) => (
              <div key={a.id} className="flex flex-wrap items-center gap-3 p-3 rounded-xl bg-slate-900/70 border border-slate-800">
                <div className="flex-1 min-w-[200px]">
                  <p className="text-sm font-medium text-slate-100">{a.name || a.email || a.user_id}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {a.email || ''}
                    {a.username ? ` · @${a.username}` : ''} · {fmtDate(a.created_at)} · स्थिति: <b className="text-slate-200">{a.status}</b>
                  </p>
                </div>
                {String(a.status).toLowerCase() === 'pending' && (
                  <>
                    <button
                      onClick={() => handleArtistDecision(a.id, 'approve')}
                      className="px-3 py-2 rounded-lg text-[11px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/25 cursor-pointer"
                    >
                      Approve
                    </button>
                    <button
                      onClick={() => handleArtistDecision(a.id, 'reject')}
                      className="px-3 py-2 rounded-lg text-[11px] font-semibold bg-red-500/15 text-red-300 border border-red-500/40 hover:bg-red-500/25 cursor-pointer"
                    >
                      Reject
                    </button>
                  </>
                )}
              </div>
            ))}
            {artists.length === 0 && !loading && <p className="text-xs text-slate-500">कोई artist आवेदन नहीं।</p>}
          </div>
        </div>
      )}

      {subTab === 'settings' && (
        <div className={panelCls}>
          <div className="grid md:grid-cols-2 gap-3">
            <div>
              <p className={labelCls}>Site Title</p>
              <input className={`${inputCls} w-full mt-1`} value={settingsForm.site_title} onChange={(e) => setSettingsForm({ ...settingsForm, site_title: e.target.value })} />
            </div>
            <div>
              <p className={labelCls}>Contact Email</p>
              <input className={`${inputCls} w-full mt-1`} value={settingsForm.contact_email} onChange={(e) => setSettingsForm({ ...settingsForm, contact_email: e.target.value })} />
            </div>
            <div className="md:col-span-2">
              <p className={labelCls}>Site Description</p>
              <textarea className={`${inputCls} w-full mt-1`} rows={3} value={settingsForm.site_description} onChange={(e) => setSettingsForm({ ...settingsForm, site_description: e.target.value })} />
            </div>
            <div>
              <p className={labelCls}>Site Logo URL</p>
              <input className={`${inputCls} w-full mt-1`} value={settingsForm.site_logo} onChange={(e) => setSettingsForm({ ...settingsForm, site_logo: e.target.value })} />
            </div>
            <div>
              <p className={labelCls}>Social Links (JSON text)</p>
              <input className={`${inputCls} w-full mt-1`} value={settingsForm.social_links} onChange={(e) => setSettingsForm({ ...settingsForm, social_links: e.target.value })} placeholder="{&quot;twitter&quot;:&quot;…&quot;}" />
            </div>
          </div>
          <button
            onClick={handleSaveSettings}
            className="mt-4 px-4 py-2.5 rounded-xl text-xs font-bold bg-amber-500 text-slate-950 hover:bg-amber-400 cursor-pointer"
          >
            Settings सहेजें
          </button>
          {settings?.updated_at ? (
            <p className="mt-2 text-[11px] text-slate-500">अंतिम update: {fmtDate(String(settings.updated_at))}</p>
          ) : null}
        </div>
      )}

      {subTab === 'navigation' && (
        <div className={panelCls}>
          <div className="flex flex-wrap items-end gap-2">
            <div>
              <p className={labelCls}>Label *</p>
              <input className={inputCls} value={newNav.label} onChange={(e) => setNewNav({ ...newNav, label: e.target.value })} />
            </div>
            <div>
              <p className={labelCls}>URL *</p>
              <input className={inputCls} value={newNav.url} onChange={(e) => setNewNav({ ...newNav, url: e.target.value })} placeholder="/blog" />
            </div>
            <div>
              <p className={labelCls}>Priority</p>
              <input className={`${inputCls} w-20`} type="number" value={newNav.priority} onChange={(e) => setNewNav({ ...newNav, priority: e.target.value })} />
            </div>
            <div>
              <p className={labelCls}>Location</p>
              <select className={inputCls} value={newNav.location} onChange={(e) => setNewNav({ ...newNav, location: e.target.value })}>
                <option value="header">header</option>
                <option value="footer">footer</option>
              </select>
            </div>
            <button
              onClick={handleCreateNav}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/40 hover:bg-amber-500/30 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Item जोड़ें
            </button>
          </div>
          <div className="mt-4 space-y-2">
            {navigation.map((n) => (
              <div key={n.id} className="flex items-center gap-3 p-3 rounded-xl bg-slate-900/70 border border-slate-800">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-100">{n.label}</p>
                  <p className="text-[11px] text-slate-400">
                    {n.url} · priority {n.priority} · {n.location}
                  </p>
                </div>
                <button
                  onClick={() => handleDeleteNav(n.id, n.label)}
                  className="flex items-center gap-1 px-2.5 py-2 rounded-lg text-[11px] font-semibold bg-red-500/15 text-red-300 border border-red-500/30 hover:bg-red-500/25 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" /> हटाएँ
                </button>
              </div>
            ))}
            {navigation.length === 0 && !loading && <p className="text-xs text-slate-500">कोई navigation item नहीं।</p>}
          </div>
        </div>
      )}

      {subTab === 'logs' && (
        <div className={panelCls}>
          <div className="space-y-1.5 max-h-[560px] overflow-y-auto pr-1">
            {logs.map((l) => (
              <div key={l.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 rounded-lg bg-slate-900/70 border border-slate-800/70 text-[11px]">
                <span className={l.level === 'error' ? 'text-red-300 font-mono' : 'text-slate-400 font-mono'}>{l.level}</span>
                <span className="text-slate-500 font-mono">{l.context}</span>
                <span className="text-slate-200 flex-1 min-w-[200px]">{l.message}</span>
                <span className="text-slate-500">{fmtDate(l.created_at)}</span>
              </div>
            ))}
            {logs.length === 0 && !loading && <p className="text-xs text-slate-500">कोई log नहीं।</p>}
          </div>
        </div>
      )}
    </div>
  );
}
