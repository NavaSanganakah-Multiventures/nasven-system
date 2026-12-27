'use client';

import React, { useState, useEffect } from 'react';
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
  ChevronLeft,
  ChevronRight,
  Pencil,
  X,
  Check,
  MessageSquare,
} from 'lucide-react';
import {
  vartalekhAdminApi,
  VartalekhPostUpdateInput,
  VartalekhStats,
  VartalekhPostRow,
  VartalekhCategory,
  VartalekhUser,
  VartalekhSettings,
  VartalekhNavigationItem,
  VartalekhLog,
  VartalekhArtistApplication,
  VartalekhComment,
  VartalekhCommentStatusFilter,
  VartalekhCommentModerationStatus,
  VartalekhReviewDecision,
} from '@/lib/vartalekh-admin-api';

const POST_STATUSES = ['Draft', 'Pending Review', 'Published', 'Scheduled', 'Needs Clarification', 'Rejected'];
const COMMENTS_PAGE_SIZE = 20;
const COMMENT_STATUS_OPTIONS: Array<{ id: VartalekhCommentStatusFilter; label: string }> = [
  { id: 'pending', label: 'लंबित' },
  { id: 'approved', label: 'स्वीकृत' },
  { id: 'rejected', label: 'अस्वीकृत' },
  { id: 'all', label: 'सभी' },
];
const PROFILE_ROLES = ['Admin', 'Editor', 'Author', 'Artist', 'Subscriber'];
const VARTALEKH_SITE = 'https://vartalekh.in';
const POSTS_PAGE_SIZES = [10, 20, 50];
const USERS_PAGE_SIZES = [10, 25, 50];

type SubTab = 'overview' | 'posts' | 'comments' | 'categories' | 'users' | 'artists' | 'settings' | 'navigation' | 'logs';
type SectionKey = 'stats' | 'posts' | 'comments' | 'categories' | 'users' | 'artists' | 'settings' | 'navigation' | 'logs';

const SUB_TABS: Array<{ id: SubTab; label: string; icon: React.ElementType }> = [
  { id: 'overview', label: 'सारांश', icon: Newspaper },
  { id: 'posts', label: 'लेख (Posts)', icon: FileText },
  { id: 'comments', label: 'टिप्पणियाँ', icon: MessageSquare },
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

const panelCls = 'p-6 rounded-2xl bg-surface border border-line shadow-xl';
const inputCls =
  'px-3 py-2 rounded-lg bg-surface border border-line-strong text-xs text-foreground outline-none focus:border-amber-500/60 disabled:opacity-50';
const labelCls = 'text-[11px] font-mono tracking-wider text-muted uppercase';
const actionBtnCls =
  'flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-[11px] font-semibold bg-line hover:bg-line-strong text-foreground cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
const primaryBtnCls =
  'flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/40 hover:bg-amber-500/30 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';

const POST_STATUS_META: Record<string, { badge: string; bar: string; hint: string }> = {
  Draft: {
    badge: 'bg-muted/15 text-text-soft border-muted/40',
    bar: 'bg-muted',
    hint: 'समीक्षा के लिए Pending Review करें',
  },
  'Pending Review': {
    badge: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
    bar: 'bg-amber-400',
    hint: 'Publish या Reject करके निर्णय लें',
  },
  Published: {
    badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
    bar: 'bg-emerald-400',
    hint: 'सार्वजनिक रूप से लाइव है',
  },
  Scheduled: {
    badge: 'bg-sky-500/15 text-sky-300 border-sky-500/40',
    bar: 'bg-sky-400',
    hint: 'निर्धारित समय पर स्वतः प्रकाशित होगा',
  },
  Rejected: {
    badge: 'bg-red-500/15 text-red-300 border-red-500/40',
    bar: 'bg-red-400',
    hint: 'सुधार कर Pending Review में पुनः भेजें',
  },
  'Needs Clarification': {
    badge: 'bg-orange-500/15 text-orange-300 border-orange-500/40',
    bar: 'bg-orange-400',
    hint: 'AI समीक्षा: लेखक से सुधार अपेक्षित (कारण नीचे देखें)',
  },
};

const ROLE_BAR_COLORS = ['bg-amber-400', 'bg-sky-400', 'bg-emerald-400', 'bg-purple-400', 'bg-muted'];

function commentStatusBadge(status: string): string {
  switch ((status || '').toLowerCase()) {
    case 'approved':
      return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40';
    case 'rejected':
      return 'bg-red-500/15 text-red-300 border-red-500/40';
    case 'pending':
      return 'bg-amber-500/15 text-amber-300 border-amber-500/40';
    default:
      return 'bg-muted/15 text-text-soft border-muted/40';
  }
}

function statusMeta(status: string): { badge: string; bar: string; hint: string } {
  return (
    POST_STATUS_META[status] ?? {
      badge: 'bg-muted/15 text-text-soft border-muted/40',
      bar: 'bg-muted',
      hint: '',
    }
  );
}

/** Preview URLs only: value is re-assigned from a parsed URL (http/https
 * only), never the raw form text — CodeQL DOM-XSS clean (img src sink). */
function previewUrl(value: string): string {
  try {
    const u = new URL(value.trim());
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : '';
  } catch {
    return '';
  }
}

function fmtDate(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function fmtDateTime(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function SectionError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-3 p-3 rounded-xl bg-red-500/10 border border-red-500/40 text-xs text-red-300">
      <span className="flex-1 min-w-[200px]">{message}</span>
      <button
        onClick={onRetry}
        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-surface hover:bg-line text-foreground border border-line-strong cursor-pointer"
      >
        <RefreshCw className="w-3 h-3" /> पुनः प्रयास
      </button>
    </div>
  );
}

function SkeletonRows({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-2" aria-label="लोड हो रहा है">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-14 rounded-xl bg-surface/70 border border-line animate-pulse" />
      ))}
    </div>
  );
}

function EmptyState({
  text,
  actionLabel,
  onAction,
}: {
  text: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="p-6 rounded-xl border border-dashed border-line text-center">
      <p className="text-xs text-muted">{text}</p>
      {actionLabel && onAction && (
        <button
          onClick={onAction}
          className="mt-3 px-3 py-2 rounded-lg text-[11px] font-semibold bg-surface hover:bg-line text-foreground border border-line-strong cursor-pointer"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

function PrevNextBar({
  label,
  onPrev,
  onNext,
  prevDisabled,
  nextDisabled,
  loading,
}: {
  label: string;
  onPrev: () => void;
  onNext: () => void;
  prevDisabled: boolean;
  nextDisabled: boolean;
  loading?: boolean;
}) {
  const btn =
    'flex items-center gap-1 px-3 py-2 rounded-lg text-[11px] font-semibold bg-surface hover:bg-line text-foreground border border-line-strong cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed';
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
      <span className="text-[11px] text-muted">
        {loading ? 'लोड हो रहा है…' : label}
      </span>
      <div className="flex items-center gap-2">
        <button onClick={onPrev} disabled={prevDisabled || loading} className={btn}>
          <ChevronLeft className="w-3.5 h-3.5" /> पिछला
        </button>
        <button onClick={onNext} disabled={nextDisabled || loading} className={btn}>
          अगला <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

export function VartalekhManagementView({ token }: Props) {
  const [subTab, setSubTab] = useState<SubTab>('overview');
  const [loading, setLoading] = useState(false);
  const [forbidden, setForbidden] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [sectionErrors, setSectionErrors] = useState<Partial<Record<SectionKey, string>>>({});
  const [sectionLoading, setSectionLoadingState] = useState<Partial<Record<SectionKey, boolean>>>({});

  const [stats, setStats] = useState<VartalekhStats | null>(null);

  const [posts, setPosts] = useState<VartalekhPostRow[]>([]);
  const [postStatusFilter, setPostStatusFilter] = useState('ALL');
  const [postQueryDraft, setPostQueryDraft] = useState('');
  const [appliedPostQuery, setAppliedPostQuery] = useState('');
  const [postsPage, setPostsPage] = useState(1);
  const [postsPageSize, setPostsPageSize] = useState(10);
  const [busyPostId, setBusyPostId] = useState<string | null>(null);
  const [needsReviewOnly, setNeedsReviewOnly] = useState(false);
  const [busyReviewPostId, setBusyReviewPostId] = useState<string | null>(null);

  const [comments, setComments] = useState<VartalekhComment[]>([]);
  const [commentStatusFilter, setCommentStatusFilter] = useState<VartalekhCommentStatusFilter>('pending');
  const [commentsPage, setCommentsPage] = useState(1);
  const [commentsHasNext, setCommentsHasNext] = useState(false);
  const [busyCommentId, setBusyCommentId] = useState<string | null>(null);
  const [busyCommentAction, setBusyCommentAction] = useState<string | null>(null);

  const [editingPost, setEditingPost] = useState<VartalekhPostRow | null>(null);
  const [editForm, setEditForm] = useState({ title: '', excerpt: '', cover_image_url: '' });
  const [editOriginal, setEditOriginal] = useState({ title: '', excerpt: '', cover_image_url: '' });
  const [editLoading, setEditLoading] = useState(false);
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [editNote, setEditNote] = useState<string | null>(null);

  const [categories, setCategories] = useState<VartalekhCategory[]>([]);
  const [newCategory, setNewCategory] = useState({ name: '', slug: '', description: '' });
  const [creatingCategory, setCreatingCategory] = useState(false);
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [categoryForm, setCategoryForm] = useState({ name: '', slug: '', description: '' });
  const [savingCategoryId, setSavingCategoryId] = useState<string | null>(null);
  const [deletingCategoryId, setDeletingCategoryId] = useState<string | null>(null);

  const [users, setUsers] = useState<VartalekhUser[]>([]);
  const [usersPage, setUsersPage] = useState(1);
  const [usersPageSize, setUsersPageSize] = useState(25);
  const [usersHasNext, setUsersHasNext] = useState(false);
  const [busyUserRoleId, setBusyUserRoleId] = useState<string | null>(null);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [userForm, setUserForm] = useState({ name: '', email: '', username: '' });
  const [savingUserId, setSavingUserId] = useState<string | null>(null);

  const [artists, setArtists] = useState<VartalekhArtistApplication[]>([]);
  const [artistStatusFilter, setArtistStatusFilter] = useState('ALL');
  const [busyArtistId, setBusyArtistId] = useState<string | null>(null);

  const [settings, setSettings] = useState<VartalekhSettings | null>(null);
  const [settingsForm, setSettingsForm] = useState({ site_title: '', site_description: '', site_logo: '', contact_email: '', social_links: '' });
  const [savingSettings, setSavingSettings] = useState(false);

  const [navigation, setNavigation] = useState<VartalekhNavigationItem[]>([]);
  const [newNav, setNewNav] = useState({ label: '', url: '', priority: '1', location: 'header' });
  const [creatingNav, setCreatingNav] = useState(false);
  const [editingNavId, setEditingNavId] = useState<string | null>(null);
  const [navForm, setNavForm] = useState({ label: '', url: '', priority: '1', location: 'header' });
  const [savingNavId, setSavingNavId] = useState<string | null>(null);
  const [deletingNavId, setDeletingNavId] = useState<string | null>(null);

  const [logs, setLogs] = useState<VartalekhLog[]>([]);
  const [logLevelFilter, setLogLevelFilter] = useState('ALL');
  const [logQuery, setLogQuery] = useState('');

  const setSectionLoading = (key: SectionKey, value: boolean) =>
    setSectionLoadingState((prev) => ({ ...prev, [key]: value }));

  const clearSectionError = (key: SectionKey) =>
    setSectionErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });

  const failSection = (key: SectionKey, status: number, message?: string) => {
    const text =
      status === 403
        ? 'इस खंड के लिए पहुँच अस्वीकृत (403) — verified superadmin session आवश्यक है।'
        : message || `त्रुटि (HTTP ${status})`;
    setSectionErrors((prev) => ({ ...prev, [key]: text }));
    // Only the stats probe drives the full-tab forbidden screen; any other
    // section failing stays inline so the rest of the tab keeps working.
    if (key === 'stats' && status === 403) setForbidden(true);
  };

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 4500);
    return () => clearTimeout(t);
  }, [notice]);

  async function fetchStats(isCancelled?: () => boolean) {
    if (!token) return;
    setSectionLoading('stats', true);
    const res = await vartalekhAdminApi.getStats(token);
    if (isCancelled?.()) return;
    if (res.success && res.data) {
      setStats(res.data);
      setForbidden(false);
      clearSectionError('stats');
    } else {
      failSection('stats', res.status, res.message);
    }
    setSectionLoading('stats', false);
  }

  async function fetchPosts(
    status: string = postStatusFilter,
    q: string = appliedPostQuery,
    isCancelled?: () => boolean,
  ) {
    if (!token) return;
    setSectionLoading('posts', true);
    const res = await vartalekhAdminApi.listPosts(token, status, q || undefined);
    if (isCancelled?.()) return;
    if (res.success && Array.isArray(res.data)) {
      setPosts(res.data);
      clearSectionError('posts');
    } else {
      failSection('posts', res.status, res.message);
    }
    setSectionLoading('posts', false);
  }

  async function fetchComments(
    status: VartalekhCommentStatusFilter = commentStatusFilter,
    page: number = commentsPage,
    isCancelled?: () => boolean,
  ) {
    if (!token) return;
    setSectionLoading('comments', true);
    const res = await vartalekhAdminApi.listDashboardComments(token, status, page, COMMENTS_PAGE_SIZE);
    if (isCancelled?.()) return;
    if (res.success && Array.isArray(res.data)) {
      setComments(res.data);
      // No total-count field: a full page means a next page may exist; a
      // short page (< limit) is the last one.
      setCommentsHasNext(res.data.length >= COMMENTS_PAGE_SIZE);
      setCommentsPage(page);
      clearSectionError('comments');
    } else {
      failSection('comments', res.status, res.message);
    }
    setSectionLoading('comments', false);
  }

  async function fetchCategories(isCancelled?: () => boolean) {
    if (!token) return;
    setSectionLoading('categories', true);
    const res = await vartalekhAdminApi.listCategories(token);
    if (isCancelled?.()) return;
    if (res.success && Array.isArray(res.data)) {
      setCategories(res.data);
      clearSectionError('categories');
    } else {
      failSection('categories', res.status, res.message);
    }
    setSectionLoading('categories', false);
  }

  async function fetchUsers(
    page: number = usersPage,
    size: number = usersPageSize,
    isCancelled?: () => boolean,
  ) {
    if (!token) return;
    setSectionLoading('users', true);
    // Probe one extra row (limit+1) so "has next page" is exact without a
    // total-count field; the extra row is never displayed.
    const res = await vartalekhAdminApi.listUsers(token, page, size + 1);
    if (isCancelled?.()) return;
    if (res.success && Array.isArray(res.data)) {
      setUsers(res.data.slice(0, size));
      setUsersHasNext(res.data.length > size);
      setUsersPage(page);
      clearSectionError('users');
    } else {
      failSection('users', res.status, res.message);
    }
    setSectionLoading('users', false);
  }

  async function fetchArtists(isCancelled?: () => boolean) {
    if (!token) return;
    setSectionLoading('artists', true);
    const res = await vartalekhAdminApi.listArtistApplications(token);
    if (isCancelled?.()) return;
    if (res.success && Array.isArray(res.data)) {
      setArtists(res.data);
      clearSectionError('artists');
    } else {
      failSection('artists', res.status, res.message);
    }
    setSectionLoading('artists', false);
  }

  async function fetchSettings(isCancelled?: () => boolean) {
    if (!token) return;
    setSectionLoading('settings', true);
    const res = await vartalekhAdminApi.getSettings(token);
    if (isCancelled?.()) return;
    if (res.success && res.data) {
      setSettings(res.data);
      setSettingsForm({
        site_title: res.data.site_title || '',
        site_description: res.data.site_description || '',
        site_logo: res.data.site_logo || '',
        contact_email: res.data.contact_email || '',
        social_links: res.data.social_links || '',
      });
      clearSectionError('settings');
    } else {
      failSection('settings', res.status, res.message);
    }
    setSectionLoading('settings', false);
  }

  async function fetchNavigation(isCancelled?: () => boolean) {
    if (!token) return;
    setSectionLoading('navigation', true);
    const res = await vartalekhAdminApi.listNavigation(token);
    if (isCancelled?.()) return;
    if (res.success && Array.isArray(res.data)) {
      setNavigation(res.data);
      clearSectionError('navigation');
    } else {
      failSection('navigation', res.status, res.message);
    }
    setSectionLoading('navigation', false);
  }

  async function fetchLogs(isCancelled?: () => boolean) {
    if (!token) return;
    setSectionLoading('logs', true);
    const res = await vartalekhAdminApi.listLogs(token);
    if (isCancelled?.()) return;
    if (res.success && Array.isArray(res.data)) {
      setLogs(res.data);
      clearSectionError('logs');
    } else {
      failSection('logs', res.status, res.message);
    }
    setSectionLoading('logs', false);
  }

  async function loadAll(isCancelled?: () => boolean) {
    if (!token) return;
    setLoading(true);
    await Promise.all([
      fetchStats(isCancelled),
      fetchPosts(postStatusFilter, appliedPostQuery, isCancelled),
      fetchComments(commentStatusFilter, commentsPage, isCancelled),
      fetchCategories(isCancelled),
      fetchUsers(1, usersPageSize, isCancelled),
      fetchArtists(isCancelled),
      fetchSettings(isCancelled),
      fetchNavigation(isCancelled),
      fetchLogs(isCancelled),
    ]);
    if (!isCancelled?.()) setLoading(false);
  }

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) void loadAll(() => cancelled);
    });
    return () => {
      cancelled = true;
    };
    // Initial load per token; per-section refetches happen in the handlers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const applyPostFilter = (status: string, q: string = appliedPostQuery) => {
    setPostStatusFilter(status);
    setAppliedPostQuery(q);
    // An explicit server-side filter/search resets the client-side
    // "needs review" view so its result is never confusingly empty.
    setNeedsReviewOnly(false);
    setPostsPage(1);
    void fetchPosts(status, q);
  };

  const clearPostFilters = () => {
    setPostQueryDraft('');
    setNeedsReviewOnly(false);
    applyPostFilter('ALL', '');
  };

  const toggleNeedsReviewOnly = () => {
    setNeedsReviewOnly((v) => !v);
    setPostsPage(1);
  };

  const handlePostStatus = async (id: string, status: string) => {
    if (!token || busyPostId) return;
    setBusyPostId(id);
    const res = await vartalekhAdminApi.updatePostStatus(token, id, status);
    if (res.success) {
      clearSectionError('posts');
      setPosts((prev) => prev.map((p) => (p.id === id ? { ...p, status } : p)));
      setNotice(`लेख status "${status}" किया गया।`);
      void fetchStats();
    } else {
      failSection('posts', res.status, res.message);
    }
    setBusyPostId(null);
  };

  const handleReviewPost = async (id: string, decision: VartalekhReviewDecision) => {
    if (!token || busyReviewPostId) return;
    setBusyReviewPostId(id);
    const res = await vartalekhAdminApi.reviewPost(token, id, decision);
    if (res.success) {
      clearSectionError('posts');
      setNotice(
        decision === 'approve'
          ? 'लंबित संस्करण प्रकाशित किया गया।'
          : 'लंबित संस्करण त्याग दिया गया — पुराना संस्करण ही लाइव है।',
      );
      await Promise.all([fetchPosts(), fetchStats()]);
    } else {
      failSection('posts', res.status, res.message);
    }
    setBusyReviewPostId(null);
  };

  const handleFixSlug = async (id: string) => {
    if (!token || busyPostId) return;
    setBusyPostId(id);
    const res = await vartalekhAdminApi.fixPostSlug(token, id);
    if (res.success) {
      clearSectionError('posts');
      const newSlug = res.data?.newSlug;
      setPosts((prev) => prev.map((p) => (p.id === id && newSlug ? { ...p, slug: newSlug } : p)));
      setNotice(newSlug ? `Slug ठीक किया गया: /${newSlug}` : 'Slug ठीक किया गया।');
    } else {
      failSection('posts', res.status, res.message);
    }
    setBusyPostId(null);
  };

  const openEditPost = async (post: VartalekhPostRow) => {
    if (!token) return;
    const fromList = {
      title: post.title || '',
      excerpt: post.excerpt || '',
      cover_image_url: post.cover_image_url || '',
    };
    setEditingPost(post);
    setEditForm(fromList);
    setEditOriginal(fromList);
    setEditError(null);
    setEditNote(null);
    setEditLoading(true);
    const res = await vartalekhAdminApi.getPost(token, post.id);
    const wrapped = res.data as (VartalekhPostRow & { post?: VartalekhPostRow }) | undefined;
    const detail = wrapped?.post ?? wrapped;
    if (res.success && detail && typeof detail === 'object' && !Array.isArray(detail) && typeof detail.title === 'string') {
      const fromDetail = {
        title: detail.title || fromList.title,
        excerpt: detail.excerpt || '',
        cover_image_url: detail.cover_image_url || '',
      };
      setEditForm(fromDetail);
      setEditOriginal(fromDetail);
    } else {
      // Fallback: list-row values stay editable (title/cover are exact there;
      // excerpt may be a server-derived snippet, so warn before saving).
      setEditNote('विस्तृत विवरण लोड नहीं हो सका — सूची के मान दिखाए गए हैं। सहेजने से पहले excerpt अवश्य जाँच लें।');
    }
    setEditLoading(false);
  };

  const closeEditPost = () => {
    if (editSaving) return;
    setEditingPost(null);
    setEditError(null);
    setEditNote(null);
  };

  const handleSavePostEdit = async () => {
    if (!token || !editingPost || editSaving) return;
    if (!editForm.title.trim()) {
      setEditError('शीर्षक खाली नहीं हो सकता।');
      return;
    }
    const payload: VartalekhPostUpdateInput = {};
    if (editForm.title.trim() !== editOriginal.title) payload.title = editForm.title.trim();
    if (editForm.excerpt.trim() !== editOriginal.excerpt.trim())
      payload.excerpt = editForm.excerpt.trim() || null;
    if (editForm.cover_image_url.trim() !== editOriginal.cover_image_url.trim())
      payload.cover_image_url = editForm.cover_image_url.trim() || null;
    if (Object.keys(payload).length === 0) {
      setEditError('कोई बदलाव नहीं है — सहेजने के लिए कुछ बदलें।');
      return;
    }
    setEditSaving(true);
    setEditError(null);
    const res = await vartalekhAdminApi.updatePost(token, editingPost.id, payload);
    if (res.success) {
      const saved = res.data?.post;
      setPosts((prev) =>
        prev.map((p) =>
          p.id === editingPost.id
            ? {
                ...p,
                title: saved?.title ?? payload.title ?? p.title,
                excerpt: payload.excerpt !== undefined ? payload.excerpt : p.excerpt,
                cover_image_url: payload.cover_image_url !== undefined ? payload.cover_image_url : p.cover_image_url,
              }
            : p
        )
      );
      clearSectionError('posts');
      setNotice('लेख अपडेट हो गया।');
      setEditingPost(null);
      setEditNote(null);
    } else {
      setEditError(
        res.status === 403
          ? 'सहेजना अस्वीकृत (403) — केवल लेख के author या verified superadmin ही संपादित कर सकते हैं।'
          : res.message || `सहेजना विफल (HTTP ${res.status})`
      );
    }
    setEditSaving(false);
  };

  const applyCommentFilter = (status: VartalekhCommentStatusFilter) => {
    setCommentStatusFilter(status);
    setCommentsPage(1);
    void fetchComments(status, 1);
  };

  const handleModerateComment = async (id: string, status: VartalekhCommentModerationStatus) => {
    if (!token || busyCommentId) return;
    setBusyCommentId(id);
    setBusyCommentAction(status);
    const res = await vartalekhAdminApi.moderateComment(token, id, status);
    if (res.success) {
      clearSectionError('comments');
      setNotice(status === 'approved' ? 'टिप्पणी स्वीकृत की गई।' : 'टिप्पणी अस्वीकृत की गई।');
      await fetchComments();
    } else {
      failSection('comments', res.status, res.message);
    }
    setBusyCommentId(null);
    setBusyCommentAction(null);
  };

  const handleDeleteComment = async (id: string) => {
    if (!token || busyCommentId || !confirm('यह टिप्पणी स्थायी रूप से हटाएँ?')) return;
    const wasOnlyRowOnPage = comments.length === 1 && commentsPage > 1;
    setBusyCommentId(id);
    setBusyCommentAction('delete');
    const res = await vartalekhAdminApi.deleteComment(token, id);
    if (res.success) {
      clearSectionError('comments');
      setNotice('टिप्पणी हटा दी गई।');
      await fetchComments(commentStatusFilter, wasOnlyRowOnPage ? commentsPage - 1 : commentsPage);
    } else {
      failSection('comments', res.status, res.message);
    }
    setBusyCommentId(null);
    setBusyCommentAction(null);
  };

  const handleCreateCategory = async () => {
    if (!token || !newCategory.name.trim() || creatingCategory) return;
    setCreatingCategory(true);
    const res = await vartalekhAdminApi.createCategory(token, {
      name: newCategory.name.trim(),
      slug: newCategory.slug.trim() || undefined,
      description: newCategory.description.trim() || null,
    });
    if (res.success) {
      clearSectionError('categories');
      setNewCategory({ name: '', slug: '', description: '' });
      setNotice('श्रेणी जुड़ गई।');
      void fetchCategories();
      void fetchStats();
    } else {
      failSection('categories', res.status, res.message);
    }
    setCreatingCategory(false);
  };

  const openEditCategory = (c: VartalekhCategory) => {
    setEditingCategoryId(c.id);
    setCategoryForm({ name: c.name || '', slug: c.slug || '', description: c.description || '' });
  };

  const handleSaveCategory = async (id: string) => {
    if (!token || savingCategoryId) return;
    if (!categoryForm.name.trim()) {
      failSection('categories', 400, 'श्रेणी का नाम खाली नहीं हो सकता।');
      return;
    }
    setSavingCategoryId(id);
    const res = await vartalekhAdminApi.updateCategory(token, id, {
      name: categoryForm.name.trim(),
      ...(categoryForm.slug.trim() ? { slug: categoryForm.slug.trim() } : {}),
      description: categoryForm.description.trim() || null,
    });
    if (res.success) {
      clearSectionError('categories');
      setEditingCategoryId(null);
      setNotice('श्रेणी अपडेट हो गई।');
      void fetchCategories();
      void fetchStats();
    } else {
      failSection('categories', res.status, res.message);
    }
    setSavingCategoryId(null);
  };

  const handleDeleteCategory = async (id: string, name: string) => {
    if (!token || deletingCategoryId || !confirm(`श्रेणी "${name}" हटाएँ? इससे जुड़े लेखों पर असर पड़ सकता है।`)) return;
    setDeletingCategoryId(id);
    const res = await vartalekhAdminApi.deleteCategory(token, id);
    if (res.success) {
      clearSectionError('categories');
      if (editingCategoryId === id) setEditingCategoryId(null);
      setNotice('श्रेणी हटा दी गई।');
      void fetchCategories();
      void fetchStats();
    } else {
      failSection('categories', res.status, res.message);
    }
    setDeletingCategoryId(null);
  };

  const handleUserRole = async (id: string, role: string) => {
    if (!token || busyUserRoleId) return;
    setBusyUserRoleId(id);
    const res = await vartalekhAdminApi.updateUserRole(token, id, role);
    if (res.success) {
      clearSectionError('users');
      setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, role } : u)));
      setNotice(`Role "${role}" सेट किया गया।`);
      void fetchStats();
    } else {
      failSection('users', res.status, res.message);
    }
    setBusyUserRoleId(null);
  };

  const openEditUser = (u: VartalekhUser) => {
    setEditingUserId(u.id);
    setUserForm({ name: u.name || '', email: u.email || '', username: u.username || '' });
  };

  const handleSaveUser = async (id: string) => {
    if (!token || savingUserId) return;
    const current = users.find((u) => u.id === id);
    if (!current) return;
    const payload: { name?: string; email?: string; username?: string } = {};
    if (userForm.name.trim() !== (current.name || '').trim()) payload.name = userForm.name.trim();
    if (userForm.email.trim().toLowerCase() !== (current.email || '').toLowerCase()) payload.email = userForm.email.trim().toLowerCase();
    if (userForm.username.trim() !== (current.username || '').trim()) payload.username = userForm.username.trim();
    if (Object.keys(payload).length === 0) {
      failSection('users', 400, 'कोई बदलाव नहीं है — सहेजने के लिए कुछ बदलें।');
      return;
    }
    if (payload.name !== undefined && !payload.name) {
      failSection('users', 400, 'Name खाली नहीं हो सकता।');
      return;
    }
    if (payload.email !== undefined && !payload.email.includes('@')) {
      failSection('users', 400, 'मान्य email डालें।');
      return;
    }
    setSavingUserId(id);
    const res = await vartalekhAdminApi.updateUser(token, id, payload);
    if (res.success) {
      clearSectionError('users');
      setUsers((prev) =>
        prev.map((u) =>
          u.id === id
            ? {
                ...u,
                name: payload.name !== undefined ? payload.name : u.name,
                email: payload.email !== undefined ? payload.email : u.email,
                username: payload.username !== undefined ? payload.username : u.username,
              }
            : u
        )
      );
      setEditingUserId(null);
      setNotice('उपयोगकर्ता अपडेट हो गया।');
    } else {
      failSection('users', res.status, res.message);
    }
    setSavingUserId(null);
  };

  const handleArtistDecision = async (id: string, action: 'approve' | 'reject') => {
    if (!token || busyArtistId) return;
    setBusyArtistId(id);
    const res = await vartalekhAdminApi.decideArtistApplication(token, id, action);
    if (res.success) {
      clearSectionError('artists');
      setArtists((prev) =>
        prev.map((a) => (a.id === id ? { ...a, status: action === 'approve' ? 'approved' : 'rejected' } : a))
      );
      setNotice(action === 'approve' ? 'Artist आवेदन स्वीकृत किया गया।' : 'Artist आवेदन अस्वीकृत किया गया।');
      void fetchStats();
    } else {
      failSection('artists', res.status, res.message);
    }
    setBusyArtistId(null);
  };

  const handleSaveSettings = async () => {
    if (!token || savingSettings) return;
    if (settingsForm.social_links.trim()) {
      try {
        JSON.parse(settingsForm.social_links);
      } catch {
        failSection('settings', 400, 'Social Links मान्य JSON नहीं है — जाँच कर पुनः सहेजें।');
        return;
      }
    }
    setSavingSettings(true);
    const res = await vartalekhAdminApi.updateSettings(token, { ...settingsForm });
    if (res.success) {
      clearSectionError('settings');
      setNotice('Site settings सहेजे गए।');
      void fetchSettings();
    } else {
      failSection('settings', res.status, res.message);
    }
    setSavingSettings(false);
  };

  const handleCreateNav = async () => {
    if (!token || !newNav.label.trim() || !newNav.url.trim() || creatingNav) return;
    setCreatingNav(true);
    const res = await vartalekhAdminApi.createNavigationItem(token, {
      label: newNav.label.trim(),
      url: newNav.url.trim(),
      priority: Number(newNav.priority) || 1,
      location: newNav.location,
    });
    if (res.success) {
      clearSectionError('navigation');
      setNewNav({ label: '', url: '', priority: '1', location: 'header' });
      setNotice('Navigation item जुड़ गया।');
      void fetchNavigation();
    } else {
      failSection('navigation', res.status, res.message);
    }
    setCreatingNav(false);
  };

  const openEditNav = (n: VartalekhNavigationItem) => {
    setEditingNavId(n.id);
    setNavForm({ label: n.label || '', url: n.url || '', priority: String(n.priority ?? 1), location: n.location || 'header' });
  };

  const handleSaveNav = async (id: string) => {
    if (!token || savingNavId) return;
    if (!navForm.label.trim() || !navForm.url.trim()) {
      failSection('navigation', 400, 'Label और URL दोनों आवश्यक हैं।');
      return;
    }
    setSavingNavId(id);
    const res = await vartalekhAdminApi.updateNavigationItem(token, id, {
      label: navForm.label.trim(),
      url: navForm.url.trim(),
      priority: Number(navForm.priority) || 1,
      location: navForm.location,
    });
    if (res.success) {
      clearSectionError('navigation');
      setEditingNavId(null);
      setNotice('Navigation item अपडेट हो गया।');
      void fetchNavigation();
    } else {
      failSection('navigation', res.status, res.message);
    }
    setSavingNavId(null);
  };

  const handleDeleteNav = async (id: string, label: string) => {
    if (!token || deletingNavId || !confirm(`Navigation item "${label}" हटाएँ?`)) return;
    setDeletingNavId(id);
    const res = await vartalekhAdminApi.deleteNavigationItem(token, id);
    if (res.success) {
      clearSectionError('navigation');
      if (editingNavId === id) setEditingNavId(null);
      setNotice('Navigation item हटा दिया गया।');
      void fetchNavigation();
    } else {
      failSection('navigation', res.status, res.message);
    }
    setDeletingNavId(null);
  };

  // ------------------------------------------------------------ derived data
  const postStatusCounts: Record<string, number> = {};
  for (const p of stats?.posts ?? []) postStatusCounts[p.status] = p.count;
  // Client-side only: narrows the already-loaded rows to those whose
  // author edit of a live Published post awaits review.
  const needsReviewCount = posts.filter((p) => p.needs_review).length;
  const postsForDisplay = needsReviewOnly ? posts.filter((p) => p.needs_review) : posts;
  const postsTotalPages = Math.max(1, Math.ceil(postsForDisplay.length / postsPageSize));
  const safePostsPage = Math.min(postsPage, postsTotalPages);
  const visiblePosts = postsForDisplay.slice((safePostsPage - 1) * postsPageSize, safePostsPage * postsPageSize);
  const postsLoading = Boolean(sectionLoading.posts);

  const usersTotalPages = stats?.totalUsers ? Math.max(1, Math.ceil(stats.totalUsers / usersPageSize)) : null;
  const usersCanNext = usersTotalPages ? usersPage < usersTotalPages : usersHasNext;

  const artistStatusOptions = ['ALL', ...Array.from(new Set(artists.map((a) => String(a.status || 'unknown'))))];
  const artistFiltered =
    artistStatusFilter === 'ALL' ? artists : artists.filter((a) => String(a.status || 'unknown') === artistStatusFilter);

  const logLevelCounts: Record<string, number> = {};
  for (const l of logs) {
    const lv = (l.level || 'info').toLowerCase();
    logLevelCounts[lv] = (logLevelCounts[lv] || 0) + 1;
  }
  const logLevels = Object.keys(logLevelCounts);
  const logQueryLower = logQuery.trim().toLowerCase();
  const filteredLogs = logs.filter((l) => {
    if (logLevelFilter !== 'ALL' && (l.level || '').toLowerCase() !== logLevelFilter) return false;
    if (!logQueryLower) return true;
    return `${l.level} ${l.context} ${l.message}`.toLowerCase().includes(logQueryLower);
  });

  const sortedNavigation = [...navigation].sort(
    (a, b) => String(a.location).localeCompare(String(b.location)) || Number(a.priority) - Number(b.priority)
  );

  const tabCount = (id: SubTab): string | null => {
    if (!stats) return null;
    switch (id) {
      case 'posts':
        return String(stats.totalPosts);
      case 'categories':
        return String(stats.totalCategories);
      case 'users':
        return String(stats.totalUsers);
      case 'artists':
        return stats.pendingArtistApplications > 0 ? String(stats.pendingArtistApplications) : null;
      default:
        return null;
    }
  };

  if (!token) {
    return (
      <div className={panelCls}>
        <p className="text-sm text-text-soft">Admin session token उपलब्ध नहीं है। कृपया पुनः login करें।</p>
      </div>
    );
  }

  if (forbidden) {
    return (
      <div className={`${panelCls} border-red-500/40`}>
        <div className="flex items-start gap-3">
          <ShieldAlert className="w-6 h-6 text-red-400 shrink-0 mt-0.5" />
          <div>
            <h2 className="text-base font-bold text-foreground">VartaLekh admin पहुँच अस्वीकृत</h2>
            <p className="text-xs text-muted mt-1 leading-relaxed">
              VartaLekh के admin endpoints के लिए <b>verified superadmin</b> account चाहिए (token का isSuperAdmin claim
              और database में <code>users.is_superadmin</code> दोनों)। वर्तमान session इनमें से किसी एक पर खरा नहीं उतर
              रहा है। सुनिश्चित करें कि आप superadmin account (<code>dheetantra@nasven.com</code>) से login हैं।
            </p>
            <button
              onClick={() => void loadAll()}
              className="mt-4 flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold bg-surface hover:bg-line text-foreground border border-line-strong cursor-pointer"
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
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-6 rounded-2xl bg-surface border border-line shadow-xl">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="px-2.5 py-0.5 rounded text-[11px] font-bold font-mono tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/30">
              VARTALEKH.IN
            </span>
            <h2 className="text-xl font-bold text-foreground font-serif">VartaLekh प्रबंधन केंद्र</h2>
          </div>
          <p className="text-xs text-muted mt-1">
            लेख, टिप्पणियाँ, श्रेणियाँ, उपयोगकर्ता, artist आवेदन, site settings व navigation — सब यहीं से। AI लेख generation{' '}
            <a className="text-amber-300 underline" href="https://vartalekh.in/dashboard/write" target="_blank" rel="noreferrer">
              VartaLekh Write
            </a>{' '}
            में होता है।
          </p>
        </div>
        <button
          onClick={() => void loadAll()}
          disabled={loading}
          className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold bg-surface hover:bg-line text-text-soft border border-line transition cursor-pointer disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>रिफ्रेश</span>
        </button>
      </div>

      {notice && (
        <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/40 text-xs text-emerald-300">
          <Check className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-2">
        {SUB_TABS.map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          const count = tabCount(t.id);
          return (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium border transition cursor-pointer ${
                active
                  ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                  : 'bg-surface text-muted border-line hover:text-foreground'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${active ? 'text-amber-400' : 'text-muted'}`} />
              {t.label}
              {count !== null && (
                <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${active ? 'bg-amber-500/25 text-amber-200' : 'bg-line text-muted'}`}>
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {subTab === 'overview' && (
        <div className={panelCls}>
          {sectionErrors.stats && <SectionError message={sectionErrors.stats} onRetry={() => void fetchStats()} />}
          {!stats ? (
            sectionLoading.stats ? (
              <SkeletonRows rows={3} />
            ) : (
              <EmptyState text="आँकड़े उपलब्ध नहीं हैं।" actionLabel="पुनः प्रयास करें" onAction={() => void fetchStats()} />
            )
          ) : (
            <>
              <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                {[
                  { label: 'कुल लेख', value: stats.totalPosts, hint: 'सभी लेख देखें', onClick: () => { setSubTab('posts'); applyPostFilter('ALL'); } },
                  { label: 'Pending Review', value: stats.pendingReviews, hint: stats.pendingReviews > 0 ? 'निर्णय लंबित — देखें' : 'कोई लंबित नहीं', onClick: () => { setSubTab('posts'); applyPostFilter('Pending Review'); } },
                  { label: 'कुल उपयोगकर्ता', value: stats.totalUsers, hint: 'उपयोगकर्ता प्रबंधन', onClick: () => setSubTab('users') },
                  { label: 'श्रेणियाँ', value: stats.totalCategories, hint: 'श्रेणियाँ प्रबंधित करें', onClick: () => setSubTab('categories') },
                  { label: 'Artist आवेदन (pending)', value: stats.pendingArtistApplications, hint: 'आवेदन देखें', onClick: () => setSubTab('artists') },
                ].map((c) => (
                  <button
                    key={c.label}
                    onClick={c.onClick}
                    title={c.hint}
                    className="text-left p-4 rounded-xl bg-surface/70 border border-line hover:border-amber-500/40 transition cursor-pointer"
                  >
                    <p className="text-2xl font-bold text-foreground">{c.value}</p>
                    <p className="text-[11px] text-muted mt-1">{c.label}</p>
                    <p className="text-[10px] text-amber-300/80 mt-0.5">{c.hint} →</p>
                  </button>
                ))}
              </div>
              <div className="grid md:grid-cols-2 gap-3 mt-4">
                <div className="p-4 rounded-xl bg-surface/70 border border-line">
                  <p className={labelCls}>Status अनुसार लेख — बार पर क्लिक करके उस filter से लेख खोलें</p>
                  <div className="mt-3 space-y-2.5">
                    {stats.posts.map((p) => {
                      const meta = statusMeta(p.status);
                      const pct = stats.totalPosts > 0 ? Math.round((p.count / stats.totalPosts) * 100) : 0;
                      return (
                        <button key={p.status} onClick={() => { setSubTab('posts'); applyPostFilter(p.status); }} className="w-full text-left cursor-pointer group">
                          <span className="flex items-center justify-between text-xs">
                            <span className="text-text-soft group-hover:text-amber-200">{p.status}</span>
                            <span className="text-muted">
                              <b className="text-foreground">{p.count}</b> · {pct}%
                            </span>
                          </span>
                          <span className="block mt-1 h-2 rounded-full bg-line overflow-hidden">
                            <span className={`block h-full rounded-full ${meta.bar}`} style={{ width: `${pct}%` }} />
                          </span>
                        </button>
                      );
                    })}
                    {stats.posts.length === 0 && <p className="text-xs text-muted">कोई लेख नहीं</p>}
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-surface/70 border border-line">
                  <p className={labelCls}>Role अनुसार प्रोफ़ाइल</p>
                  <div className="mt-3 space-y-2.5">
                    {[...stats.users]
                      .sort((a, b) => b.count - a.count)
                      .map((u, i) => {
                        const totalProfiles = stats.users.reduce((sum, x) => sum + x.count, 0);
                        const pct = totalProfiles > 0 ? Math.round((u.count / totalProfiles) * 100) : 0;
                        return (
                          <div key={u.role}>
                            <span className="flex items-center justify-between text-xs">
                              <span className="text-text-soft">{u.role}</span>
                              <span className="text-muted">
                                <b className="text-foreground">{u.count}</b> · {pct}%
                              </span>
                            </span>
                            <span className="block mt-1 h-2 rounded-full bg-line overflow-hidden">
                              <span className={`block h-full rounded-full ${ROLE_BAR_COLORS[i % ROLE_BAR_COLORS.length]}`} style={{ width: `${pct}%` }} />
                            </span>
                          </div>
                        );
                      })}
                    {stats.users.length === 0 && <p className="text-xs text-muted">कोई प्रोफ़ाइल नहीं</p>}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {subTab === 'posts' && (
        <div className={panelCls}>
          {sectionErrors.posts && <SectionError message={sectionErrors.posts} onRetry={() => void fetchPosts()} />}
          {/* Status filter chips with server-side counts from stats */}
          <div className="flex flex-wrap items-center gap-2 mb-3">
            {['ALL', ...POST_STATUSES].map((s) => {
              const count = s === 'ALL' ? (stats?.totalPosts ?? posts.length) : postStatusCounts[s] ?? 0;
              const active = postStatusFilter === s;
              return (
                <button
                  key={s}
                  onClick={() => applyPostFilter(s)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer transition ${
                    active
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                      : 'bg-surface text-muted border-line hover:text-foreground'
                  }`}
                >
                  {s === 'ALL' ? 'सभी' : s} <span className="opacity-80">({count})</span>
                </button>
              );
            })}
            <button
              onClick={toggleNeedsReviewOnly}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer transition ${
                needsReviewOnly
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                  : 'bg-surface text-muted border-line hover:text-foreground'
              }`}
            >
              समीक्षा लंबित <span className="opacity-80">({needsReviewCount})</span>
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              className={`${inputCls} min-w-[220px]`}
              placeholder="शीर्षक / content खोजें…"
              value={postQueryDraft}
              onChange={(e) => setPostQueryDraft(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && applyPostFilter(postStatusFilter, postQueryDraft.trim())}
            />
            <select
              className={inputCls}
              value={postStatusFilter}
              onChange={(e) => applyPostFilter(e.target.value)}
              aria-label="Status अनुसार छाँटें"
            >
              <option value="ALL">सभी status</option>
              {POST_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <button
              onClick={() => applyPostFilter(postStatusFilter, postQueryDraft.trim())}
              disabled={postsLoading}
              className={`${primaryBtnCls}`}
            >
              खोजें
            </button>
            {(postStatusFilter !== 'ALL' || appliedPostQuery || needsReviewOnly) && (
              <button onClick={clearPostFilters} className="px-3 py-2 rounded-lg text-xs font-semibold bg-surface hover:bg-line text-text-soft border border-line-strong cursor-pointer">
                Filter हटाएँ
              </button>
            )}
            <select
              className={inputCls}
              value={postsPageSize}
              onChange={(e) => {
                setPostsPageSize(Number(e.target.value));
                setPostsPage(1);
              }}
              aria-label="प्रति पृष्ठ लेख"
            >
              {POSTS_PAGE_SIZES.map((n) => (
                <option key={n} value={n}>
                  {n}/पृष्ठ
                </option>
              ))}
            </select>
            <span className="text-[11px] text-muted">
              {postsLoading
                ? 'लोड हो रहा है…'
                : `${postsForDisplay.length} परिणाम · पृष्ठ ${safePostsPage} / ${postsTotalPages} (superadmin को सभी दिखते हैं)`}
            </span>
          </div>
          <div className="mt-4 space-y-2">
            {postsLoading && posts.length === 0 ? (
              <SkeletonRows rows={4} />
            ) : (
              visiblePosts.map((p) => {
                const meta = statusMeta(p.status);
                const busy = busyPostId === p.id;
                const reviewBusy = busyReviewPostId === p.id;
                const publicUrl =
                  p.author_handle && p.category_slug && p.slug
                    ? `${VARTALEKH_SITE}/@${p.author_handle}/${p.category_slug}/${p.slug}`
                    : null;
                return (
                  <div key={p.id} className="flex flex-wrap items-center gap-3 p-3 rounded-xl bg-surface/70 border border-line">
                    <div className="flex-1 min-w-[220px]">
                      <p className="text-sm font-medium text-foreground">
                        {p.title}{' '}
                        <span className={`ml-1 px-1.5 py-0.5 rounded text-[10px] font-bold border ${meta.badge}`}>{p.status}</span>
                        {p.needs_review && (
                          <span className="ml-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40">
                            समीक्षा लंबित
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] text-muted mt-0.5">
                        {p.author_name || '—'} · {p.category_name || '—'} · /{p.slug} · {fmtDate(p.published_at || p.updated_at || p.created_at)}
                        {p.status === 'Scheduled' && p.scheduled_at ? ` · निर्धारित: ${fmtDateTime(p.scheduled_at)}` : ''}
                      </p>
                      {meta.hint && <p className="text-[11px] text-muted mt-0.5">{meta.hint}</p>}
                      {p.ai_review_reason && (
                        <p className="text-[11px] text-orange-300/90 mt-0.5">AI स्पष्टीकरण: {p.ai_review_reason}</p>
                      )}
                      {p.pending_ai_reason && p.needs_review && (
                        <p className="text-[11px] text-amber-300/80 mt-0.5">संपादन पर AI टिप्पणी: {p.pending_ai_reason}</p>
                      )}
                      {p.needs_review && (
                        <p className="text-[11px] text-amber-300/90 mt-0.5">
                          लेखक का संपादन समीक्षा के लिए लंबित है
                          {p.pending_updated_at ? ` · लंबित संस्करण: ${fmtDateTime(p.pending_updated_at)}` : ''} — प्रकाशित करने पर
                          नया संस्करण लाइव होगा, अस्वीकार करने पर पुराना ही रहेगा।
                        </p>
                      )}
                      {p.excerpt ? <p className="text-[11px] text-muted mt-0.5 line-clamp-2">{p.excerpt}</p> : null}
                    </div>
                    {p.needs_review && (
                      <>
                        <button
                          onClick={() => void handleReviewPost(p.id, 'approve')}
                          disabled={reviewBusy}
                          className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-[11px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/25 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {reviewBusy ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />} प्रकाशित करें
                        </button>
                        <button
                          onClick={() => void handleReviewPost(p.id, 'reject')}
                          disabled={reviewBusy}
                          className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-[11px] font-semibold bg-red-500/15 text-red-300 border border-red-500/40 hover:bg-red-500/25 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {reviewBusy ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <X className="w-3.5 h-3.5" />} पुराना ही रहने दें
                        </button>
                      </>
                    )}
                    <select
                      className={inputCls}
                      value={p.status}
                      disabled={busy || reviewBusy}
                      onChange={(e) => void handlePostStatus(p.id, e.target.value)}
                      aria-label="लेख status बदलें"
                    >
                      {POST_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                    <button onClick={() => void openEditPost(p)} disabled={busy || reviewBusy} className={actionBtnCls}>
                      <Pencil className="w-3.5 h-3.5" /> संपादित करें
                    </button>
                    <button
                      onClick={() => void handleFixSlug(p.id)}
                      disabled={busy || reviewBusy}
                      title="Deterministic slug सुधार (कोई AI call नहीं)"
                      className={actionBtnCls}
                    >
                      {busy ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Wrench className="w-3.5 h-3.5" />} Slug ठीक करें
                    </button>
                    {publicUrl && (
                      <a href={publicUrl} target="_blank" rel="noreferrer" className={actionBtnCls}>
                        <ExternalLink className="w-3.5 h-3.5" /> देखें
                      </a>
                    )}
                  </div>
                );
              })
            )}
            {!postsLoading && postsForDisplay.length === 0 && (
              <EmptyState
                text={
                  needsReviewOnly
                    ? 'इस सूची में समीक्षा लंबित कोई लेख नहीं है।'
                    : postStatusFilter !== 'ALL' || appliedPostQuery
                      ? 'इस filter में कोई लेख नहीं मिला। Filter हटाकर सभी लेख देखें।'
                      : 'कोई लेख नहीं मिला।'
                }
                actionLabel={postStatusFilter !== 'ALL' || appliedPostQuery || needsReviewOnly ? 'Filter हटाएँ' : undefined}
                onAction={clearPostFilters}
              />
            )}
          </div>
          <PrevNextBar
            label={`पृष्ठ ${safePostsPage} / ${postsTotalPages} · कुल ${postsForDisplay.length} परिणाम`}
            onPrev={() => setPostsPage((v) => Math.max(1, v - 1))}
            onNext={() => setPostsPage((v) => Math.min(postsTotalPages, v + 1))}
            prevDisabled={safePostsPage <= 1}
            nextDisabled={safePostsPage >= postsTotalPages}
            loading={postsLoading}
          />
        </div>
      )}

      {subTab === 'comments' && (
        <div className={panelCls}>
          {sectionErrors.comments && <SectionError message={sectionErrors.comments} onRetry={() => void fetchComments()} />}
          <div className="flex flex-wrap items-center gap-2 mb-3">
            {COMMENT_STATUS_OPTIONS.map((o) => {
              const active = commentStatusFilter === o.id;
              return (
                <button
                  key={o.id}
                  onClick={() => applyCommentFilter(o.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer transition ${
                    active
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                      : 'bg-surface text-muted border-line hover:text-foreground'
                  }`}
                >
                  {o.label} <span className="opacity-80">({o.id})</span>
                </button>
              );
            })}
            <span className="text-[11px] text-muted">
              {sectionLoading.comments
                ? 'लोड हो रहा है…'
                : `पृष्ठ ${commentsPage} · इस पृष्ठ पर ${comments.length} टिप्पणियाँ`}
            </span>
          </div>
          <div className="space-y-2">
            {sectionLoading.comments && comments.length === 0 ? (
              <SkeletonRows rows={4} />
            ) : (
              comments.map((c) => {
                const busy = busyCommentId === c.id;
                const statusLower = String(c.status || '').toLowerCase();
                return (
                  <div key={c.id} className="flex flex-wrap items-start gap-3 p-3 rounded-xl bg-surface/70 border border-line">
                    <div className="flex-1 min-w-[220px]">
                      <p className="text-[11px] text-muted">
                        <span className="text-muted">लेख:</span>{' '}
                        <span className="text-foreground font-medium">{c.post_title || c.post_id || '—'}</span>
                      </p>
                      {/* Comment body is untrusted text — rendered as TEXT
                          only (React escapes it), never as HTML. */}
                      <p className="text-sm text-foreground mt-1 whitespace-pre-wrap break-words">{c.body}</p>
                      <p className="text-[11px] text-muted mt-1.5">
                        {c.author_name || '—'}
                        {c.author_handle ? ` · @${c.author_handle}` : ''}
                        {c.parent_id ? ' · उत्तर (reply)' : ''} · {fmtDateTime(c.created_at)}{' '}
                        <span className={`ml-1 px-1.5 py-0.5 rounded text-[10px] font-bold border ${commentStatusBadge(c.status)}`}>
                          {c.status}
                        </span>
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {statusLower !== 'approved' && (
                        <button
                          onClick={() => void handleModerateComment(c.id, 'approved')}
                          disabled={busy}
                          className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-[11px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/25 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {busy && busyCommentAction === 'approved' ? (
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Check className="w-3.5 h-3.5" />
                          )}{' '}
                          Approve
                        </button>
                      )}
                      {statusLower !== 'rejected' && (
                        <button
                          onClick={() => void handleModerateComment(c.id, 'rejected')}
                          disabled={busy}
                          className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-[11px] font-semibold bg-red-500/15 text-red-300 border border-red-500/40 hover:bg-red-500/25 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {busy && busyCommentAction === 'rejected' ? (
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <X className="w-3.5 h-3.5" />
                          )}{' '}
                          Reject
                        </button>
                      )}
                      <button
                        onClick={() => void handleDeleteComment(c.id)}
                        disabled={busy}
                        className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-[11px] font-semibold bg-red-500/15 text-red-300 border border-red-500/30 hover:bg-red-500/25 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {busy && busyCommentAction === 'delete' ? (
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="w-3.5 h-3.5" />
                        )}{' '}
                        हटाएँ
                      </button>
                    </div>
                  </div>
                );
              })
            )}
            {!sectionLoading.comments && comments.length === 0 && (
              <EmptyState
                text={
                  commentStatusFilter === 'pending'
                    ? 'कोई लंबित टिप्पणी नहीं है — सभी टिप्पणियों पर निर्णय हो चुका है।'
                    : 'इस स्थिति में कोई टिप्पणी नहीं मिली।'
                }
                actionLabel={commentsPage > 1 ? 'पिछले पृष्ठ पर जाएँ' : undefined}
                onAction={commentsPage > 1 ? () => void fetchComments(commentStatusFilter, commentsPage - 1) : undefined}
              />
            )}
          </div>
          <PrevNextBar
            label={`पृष्ठ ${commentsPage}${commentsHasNext ? '' : ' (अंतिम)'}`}
            onPrev={() => void fetchComments(commentStatusFilter, Math.max(1, commentsPage - 1))}
            onNext={() => void fetchComments(commentStatusFilter, commentsPage + 1)}
            prevDisabled={commentsPage <= 1}
            nextDisabled={!commentsHasNext}
            loading={Boolean(sectionLoading.comments)}
          />
        </div>
      )}

      {subTab === 'categories' && (
        <div className={panelCls}>
          {sectionErrors.categories && <SectionError message={sectionErrors.categories} onRetry={() => void fetchCategories()} />}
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
              onClick={() => void handleCreateCategory()}
              disabled={creatingCategory || !newCategory.name.trim()}
              className={primaryBtnCls}
            >
              {creatingCategory ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />} श्रेणी जोड़ें
            </button>
            <span className="text-[11px] text-muted">{categories.length} श्रेणियाँ</span>
          </div>
          <div className="mt-4 space-y-2">
            {sectionLoading.categories && categories.length === 0 ? (
              <SkeletonRows rows={3} />
            ) : (
              categories.map((c) => {
                const editing = editingCategoryId === c.id;
                const busy = savingCategoryId === c.id || deletingCategoryId === c.id;
                return (
                  <div key={c.id} className="p-3 rounded-xl bg-surface/70 border border-line">
                    {editing ? (
                      <div className="flex flex-wrap items-end gap-2">
                        <div>
                          <p className={labelCls}>नाम *</p>
                          <input className={inputCls} value={categoryForm.name} onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value })} />
                        </div>
                        <div>
                          <p className={labelCls}>Slug (खाली = अपरिवर्तित)</p>
                          <input className={inputCls} value={categoryForm.slug} onChange={(e) => setCategoryForm({ ...categoryForm, slug: e.target.value })} />
                        </div>
                        <div>
                          <p className={labelCls}>विवरण</p>
                          <input className={inputCls} value={categoryForm.description} onChange={(e) => setCategoryForm({ ...categoryForm, description: e.target.value })} />
                        </div>
                        <button onClick={() => void handleSaveCategory(c.id)} disabled={busy} className={primaryBtnCls}>
                          {savingCategoryId === c.id ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />} सहेजें
                        </button>
                        <button onClick={() => setEditingCategoryId(null)} disabled={busy} className={actionBtnCls}>
                          <X className="w-3.5 h-3.5" /> रद्द
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-3">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-foreground">{c.name}</p>
                          <p className="text-[11px] text-muted">
                            /{c.slug}
                            {c.description ? ` · ${c.description}` : ''}
                          </p>
                        </div>
                        <button onClick={() => openEditCategory(c)} disabled={busy} className={actionBtnCls}>
                          <Pencil className="w-3.5 h-3.5" /> संपादित करें
                        </button>
                        <button
                          onClick={() => void handleDeleteCategory(c.id, c.name)}
                          disabled={busy}
                          className="flex items-center gap-1 px-2.5 py-2 rounded-lg text-[11px] font-semibold bg-red-500/15 text-red-300 border border-red-500/30 hover:bg-red-500/25 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {deletingCategoryId === c.id ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />} हटाएँ
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
            {!sectionLoading.categories && categories.length === 0 && <EmptyState text="कोई श्रेणी नहीं। ऊपर से पहली श्रेणी जोड़ें।" />}
          </div>
        </div>
      )}

      {subTab === 'users' && (
        <div className={panelCls}>
          {sectionErrors.users && <SectionError message={sectionErrors.users} onRetry={() => void fetchUsers()} />}
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <span className="text-[11px] text-muted">
              {sectionLoading.users
                ? 'लोड हो रहा है…'
                : `पृष्ठ ${usersPage}${usersTotalPages ? ` / ${usersTotalPages}` : ''} · इस पृष्ठ पर ${users.length} उपयोगकर्ता${stats ? ` · कुल ${stats.totalUsers}` : ''}`}
            </span>
            <select
              className={inputCls}
              value={usersPageSize}
              onChange={(e) => {
                const size = Number(e.target.value);
                setUsersPageSize(size);
                void fetchUsers(1, size);
              }}
              aria-label="प्रति पृष्ठ उपयोगकर्ता"
            >
              {USERS_PAGE_SIZES.map((n) => (
                <option key={n} value={n}>
                  {n}/पृष्ठ
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            {sectionLoading.users && users.length === 0 ? (
              <SkeletonRows rows={4} />
            ) : (
              users.map((u) => {
                const editing = editingUserId === u.id;
                const busy = busyUserRoleId === u.id || savingUserId === u.id;
                return (
                  <div key={u.id} className="p-3 rounded-xl bg-surface/70 border border-line">
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="flex-1 min-w-[200px]">
                        <p className="text-sm font-medium text-foreground">
                          {u.name || u.email}
                          {u.is_superadmin && (
                            <span className="ml-2 px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40">
                              SUPERADMIN
                            </span>
                          )}
                        </p>
                        <p className="text-[11px] text-muted mt-0.5">
                          {u.email}
                          {u.username ? ` · @${u.username}` : ''} · {u.is_verified ? 'Verified' : 'Unverified'} · {fmtDate(u.created_at)}
                        </p>
                      </div>
                      <select
                        className={inputCls}
                        value={u.role}
                        disabled={busy || editing}
                        onChange={(e) => void handleUserRole(u.id, e.target.value)}
                        aria-label="Role बदलें"
                      >
                        {PROFILE_ROLES.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                      <button onClick={() => (editing ? setEditingUserId(null) : openEditUser(u))} disabled={busy} className={actionBtnCls}>
                        {editing ? <X className="w-3.5 h-3.5" /> : <Pencil className="w-3.5 h-3.5" />} {editing ? 'बंद करें' : 'संपादित करें'}
                      </button>
                    </div>
                    {editing && (
                      <div className="mt-3 flex flex-wrap items-end gap-2 border-t border-line pt-3">
                        <div>
                          <p className={labelCls}>Name</p>
                          <input className={inputCls} value={userForm.name} onChange={(e) => setUserForm({ ...userForm, name: e.target.value })} />
                        </div>
                        <div>
                          <p className={labelCls}>Email</p>
                          <input className={inputCls} value={userForm.email} onChange={(e) => setUserForm({ ...userForm, email: e.target.value })} />
                        </div>
                        <div>
                          <p className={labelCls}>Username</p>
                          <input className={inputCls} value={userForm.username} onChange={(e) => setUserForm({ ...userForm, username: e.target.value })} />
                        </div>
                        <button onClick={() => void handleSaveUser(u.id)} disabled={busy} className={primaryBtnCls}>
                          {savingUserId === u.id ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />} सहेजें
                        </button>
                        <span className="text-[11px] text-muted">केवल बदले हुए fields भेजे जाते हैं।</span>
                      </div>
                    )}
                  </div>
                );
              })
            )}
            {!sectionLoading.users && users.length === 0 && (
              <EmptyState text="इस पृष्ठ पर कोई उपयोगकर्ता नहीं।" actionLabel={usersPage > 1 ? 'पिछले पृष्ठ पर जाएँ' : undefined} onAction={usersPage > 1 ? () => void fetchUsers(usersPage - 1) : undefined} />
            )}
          </div>
          <PrevNextBar
            label={`पृष्ठ ${usersPage}${usersTotalPages ? ` / ${usersTotalPages}` : ''}`}
            onPrev={() => void fetchUsers(Math.max(1, usersPage - 1))}
            onNext={() => void fetchUsers(usersPage + 1)}
            prevDisabled={usersPage <= 1}
            nextDisabled={!usersCanNext}
            loading={Boolean(sectionLoading.users)}
          />
        </div>
      )}

      {subTab === 'artists' && (
        <div className={panelCls}>
          {sectionErrors.artists && <SectionError message={sectionErrors.artists} onRetry={() => void fetchArtists()} />}
          <div className="flex flex-wrap items-center gap-2 mb-3">
            {artistStatusOptions.map((s) => {
              const count = s === 'ALL' ? artists.length : artists.filter((a) => String(a.status || 'unknown') === s).length;
              const active = artistStatusFilter === s;
              return (
                <button
                  key={s}
                  onClick={() => setArtistStatusFilter(s)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer transition ${
                    active
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                      : 'bg-surface text-muted border-line hover:text-foreground'
                  }`}
                >
                  {s === 'ALL' ? 'सभी' : s} <span className="opacity-80">({count})</span>
                </button>
              );
            })}
            <span className="text-[11px] text-muted">{artistFiltered.length} आवेदन दिख रहे हैं</span>
          </div>
          <div className="space-y-2">
            {sectionLoading.artists && artists.length === 0 ? (
              <SkeletonRows rows={3} />
            ) : (
              artistFiltered.map((a) => {
                const statusLower = String(a.status || '').toLowerCase();
                const busy = busyArtistId === a.id;
                return (
                  <div key={a.id} className="flex flex-wrap items-center gap-3 p-3 rounded-xl bg-surface/70 border border-line">
                    <div className="flex-1 min-w-[200px]">
                      <p className="text-sm font-medium text-foreground">{a.name || a.email || a.user_id}</p>
                      <p className="text-[11px] text-muted mt-0.5">
                        {a.email || ''}
                        {a.username ? ` · @${a.username}` : ''} · {fmtDate(a.created_at)} · स्थिति:{' '}
                        <b className={statusLower === 'pending' ? 'text-amber-300' : statusLower === 'approved' ? 'text-emerald-300' : 'text-foreground'}>
                          {a.status}
                        </b>
                      </p>
                    </div>
                    {statusLower === 'pending' && (
                      <>
                        <button
                          onClick={() => void handleArtistDecision(a.id, 'approve')}
                          disabled={busy}
                          className="px-3 py-2 rounded-lg text-[11px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/25 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {busy ? '…' : 'Approve'}
                        </button>
                        <button
                          onClick={() => void handleArtistDecision(a.id, 'reject')}
                          disabled={busy}
                          className="px-3 py-2 rounded-lg text-[11px] font-semibold bg-red-500/15 text-red-300 border border-red-500/40 hover:bg-red-500/25 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          Reject
                        </button>
                      </>
                    )}
                  </div>
                );
              })
            )}
            {!sectionLoading.artists && artists.length === 0 && <EmptyState text="कोई artist आवेदन नहीं।" />}
            {!sectionLoading.artists && artists.length > 0 && artistFiltered.length === 0 && (
              <EmptyState text="इस स्थिति में कोई आवेदन नहीं।" actionLabel="सभी दिखाएँ" onAction={() => setArtistStatusFilter('ALL')} />
            )}
          </div>
        </div>
      )}

      {subTab === 'settings' && (
        <div className={panelCls}>
          {sectionErrors.settings && <SectionError message={sectionErrors.settings} onRetry={() => void fetchSettings()} />}
          {sectionLoading.settings && !settings ? (
            <SkeletonRows rows={3} />
          ) : (
            <>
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
                  {previewUrl(settingsForm.site_logo) && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      key={previewUrl(settingsForm.site_logo)}
                      src={previewUrl(settingsForm.site_logo)}
                      alt="site logo preview"
                      loading="lazy"
                      className="mt-2 h-10 rounded-lg border border-line bg-surface object-contain p-1"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                  )}
                </div>
                <div>
                  <p className={labelCls}>Social Links (JSON text)</p>
                  <input className={`${inputCls} w-full mt-1`} value={settingsForm.social_links} onChange={(e) => setSettingsForm({ ...settingsForm, social_links: e.target.value })} placeholder="{&quot;twitter&quot;:&quot;…&quot;}" />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3 mt-4">
                <button
                  onClick={() => void handleSaveSettings()}
                  disabled={savingSettings}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-amber-500 text-background hover:bg-amber-400 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {savingSettings && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  Settings सहेजें
                </button>
                {settings?.updated_at ? (
                  <p className="text-[11px] text-muted">अंतिम update: {fmtDate(String(settings.updated_at))}</p>
                ) : null}
              </div>
            </>
          )}
        </div>
      )}

      {subTab === 'navigation' && (
        <div className={panelCls}>
          {sectionErrors.navigation && <SectionError message={sectionErrors.navigation} onRetry={() => void fetchNavigation()} />}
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
              onClick={() => void handleCreateNav()}
              disabled={creatingNav || !newNav.label.trim() || !newNav.url.trim()}
              className={primaryBtnCls}
            >
              {creatingNav ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />} Item जोड़ें
            </button>
            <span className="text-[11px] text-muted">{navigation.length} items</span>
          </div>
          <div className="mt-4 space-y-2">
            {sectionLoading.navigation && navigation.length === 0 ? (
              <SkeletonRows rows={3} />
            ) : (
              sortedNavigation.map((n) => {
                const editing = editingNavId === n.id;
                const busy = savingNavId === n.id || deletingNavId === n.id;
                return (
                  <div key={n.id} className="p-3 rounded-xl bg-surface/70 border border-line">
                    {editing ? (
                      <div className="flex flex-wrap items-end gap-2">
                        <div>
                          <p className={labelCls}>Label *</p>
                          <input className={inputCls} value={navForm.label} onChange={(e) => setNavForm({ ...navForm, label: e.target.value })} />
                        </div>
                        <div>
                          <p className={labelCls}>URL *</p>
                          <input className={inputCls} value={navForm.url} onChange={(e) => setNavForm({ ...navForm, url: e.target.value })} />
                        </div>
                        <div>
                          <p className={labelCls}>Priority</p>
                          <input className={`${inputCls} w-20`} type="number" value={navForm.priority} onChange={(e) => setNavForm({ ...navForm, priority: e.target.value })} />
                        </div>
                        <div>
                          <p className={labelCls}>Location</p>
                          <select className={inputCls} value={navForm.location} onChange={(e) => setNavForm({ ...navForm, location: e.target.value })}>
                            <option value="header">header</option>
                            <option value="footer">footer</option>
                          </select>
                        </div>
                        <button onClick={() => void handleSaveNav(n.id)} disabled={busy} className={primaryBtnCls}>
                          {savingNavId === n.id ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />} सहेजें
                        </button>
                        <button onClick={() => setEditingNavId(null)} disabled={busy} className={actionBtnCls}>
                          <X className="w-3.5 h-3.5" /> रद्द
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-3">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-foreground">
                            {n.label}{' '}
                            <span className="ml-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-line text-text-soft border border-line-strong">
                              {n.location}
                            </span>
                          </p>
                          <p className="text-[11px] text-muted">
                            {n.url} · priority {n.priority}
                          </p>
                        </div>
                        <button onClick={() => openEditNav(n)} disabled={busy} className={actionBtnCls}>
                          <Pencil className="w-3.5 h-3.5" /> संपादित करें
                        </button>
                        <button
                          onClick={() => void handleDeleteNav(n.id, n.label)}
                          disabled={busy}
                          className="flex items-center gap-1 px-2.5 py-2 rounded-lg text-[11px] font-semibold bg-red-500/15 text-red-300 border border-red-500/30 hover:bg-red-500/25 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {deletingNavId === n.id ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />} हटाएँ
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
            {!sectionLoading.navigation && navigation.length === 0 && <EmptyState text="कोई navigation item नहीं। ऊपर से पहला item जोड़ें।" />}
          </div>
        </div>
      )}

      {subTab === 'logs' && (
        <div className={panelCls}>
          {sectionErrors.logs && <SectionError message={sectionErrors.logs} onRetry={() => void fetchLogs()} />}
          <div className="flex flex-wrap items-center gap-2 mb-3">
            {['ALL', ...logLevels].map((lv) => {
              const count = lv === 'ALL' ? logs.length : logLevelCounts[lv] ?? 0;
              const active = logLevelFilter === lv;
              return (
                <button
                  key={lv}
                  onClick={() => setLogLevelFilter(lv)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer transition ${
                    active
                      ? lv === 'error'
                        ? 'bg-red-500/20 text-red-300 border-red-500/40'
                        : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                      : 'bg-surface text-muted border-line hover:text-foreground'
                  }`}
                >
                  {lv === 'ALL' ? 'सभी levels' : lv} <span className="opacity-80">({count})</span>
                </button>
              );
            })}
            <input
              className={`${inputCls} min-w-[200px]`}
              placeholder="context / message खोजें…"
              value={logQuery}
              onChange={(e) => setLogQuery(e.target.value)}
            />
            <span className="text-[11px] text-muted">
              {sectionLoading.logs ? 'लोड हो रहा है…' : `${filteredLogs.length} / ${logs.length} logs (ताज़ा 100 में से)`}
            </span>
          </div>
          <div className="space-y-1.5 max-h-[560px] overflow-y-auto pr-1">
            {sectionLoading.logs && logs.length === 0 ? (
              <SkeletonRows rows={4} />
            ) : (
              filteredLogs.map((l) => (
                <div key={l.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 rounded-lg bg-surface/70 border border-line/70 text-[11px]">
                  <span
                    className={`px-1.5 py-0.5 rounded font-mono font-bold ${
                      (l.level || '').toLowerCase() === 'error'
                        ? 'bg-red-500/15 text-red-300 border border-red-500/30'
                        : 'text-muted font-mono'
                    }`}
                  >
                    {l.level}
                  </span>
                  <span className="text-muted font-mono">{l.context}</span>
                  <span className="text-foreground flex-1 min-w-[200px]">{l.message}</span>
                  <span className="text-muted">{fmtDateTime(l.created_at)}</span>
                </div>
              ))
            )}
            {!sectionLoading.logs && logs.length === 0 && <EmptyState text="कोई log नहीं मिला।" />}
            {!sectionLoading.logs && logs.length > 0 && filteredLogs.length === 0 && (
              <EmptyState
                text="इस level / खोज में कोई log नहीं।"
                actionLabel="Filter हटाएँ"
                onAction={() => {
                  setLogLevelFilter('ALL');
                  setLogQuery('');
                }}
              />
            )}
          </div>
        </div>
      )}

      {/* Post edit drawer: title / excerpt / cover via PUT /posts/:id.
          Only changed fields are sent; status and content stay untouched. */}
      {editingPost && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/70"
          role="dialog"
          aria-modal="true"
          aria-label="लेख संपादित करें"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeEditPost();
          }}
        >
          <div className="w-full max-w-[520px] h-full overflow-y-auto bg-surface border-l border-line shadow-xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-foreground">लेख संपादित करें</h3>
                <p className="text-[11px] text-muted mt-1">
                  /{editingPost.slug} · {editingPost.author_name || '—'}
                </p>
              </div>
              <button onClick={closeEditPost} disabled={editSaving} className={`${actionBtnCls} shrink-0`} aria-label="बंद करें">
                <X className="w-4 h-4" />
              </button>
            </div>

            {editLoading && (
              <p className="flex items-center gap-2 text-xs text-muted">
                <RefreshCw className="w-3.5 h-3.5 animate-spin" /> लेख विवरण लोड हो रहा है…
              </p>
            )}
            {editNote && (
              <p className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/40 text-[11px] text-amber-300 leading-relaxed">
                {editNote}
              </p>
            )}
            {editError && (
              <p className="p-3 rounded-xl bg-red-500/10 border border-red-500/40 text-[11px] text-red-300 leading-relaxed">
                {editError}
              </p>
            )}

            <div>
              <p className={labelCls}>शीर्षक *</p>
              <input
                className={`${inputCls} w-full mt-1`}
                value={editForm.title}
                disabled={editSaving}
                onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
              />
            </div>
            <div>
              <p className={labelCls}>Excerpt</p>
              <textarea
                className={`${inputCls} w-full mt-1`}
                rows={4}
                disabled={editSaving}
                value={editForm.excerpt}
                onChange={(e) => setEditForm({ ...editForm, excerpt: e.target.value })}
                placeholder="लेख का छोटा सारांश…"
              />
              <p className="text-[10px] text-muted mt-1">खाली छोड़ने पर सहेजने से excerpt साफ़ हो जाएगा।</p>
            </div>
            <div>
              <p className={labelCls}>Cover Image URL</p>
              <input
                className={`${inputCls} w-full mt-1`}
                disabled={editSaving}
                value={editForm.cover_image_url}
                onChange={(e) => setEditForm({ ...editForm, cover_image_url: e.target.value })}
                placeholder="https://…"
              />
              {previewUrl(editForm.cover_image_url) && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={previewUrl(editForm.cover_image_url)}
                  src={previewUrl(editForm.cover_image_url)}
                  alt="cover preview"
                  loading="lazy"
                  className="mt-2 w-full aspect-video rounded-xl border border-line bg-surface object-cover"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
              )}
            </div>
            <p className="text-[11px] text-muted leading-relaxed">
              Slug इस form से नहीं बदलता — उसके लिए सूची में <b className="text-text-soft">Slug ठीक करें</b> का उपयोग करें।
              Status व content अपरिवर्तित रहते हैं।
            </p>

            <div className="flex items-center gap-2 pt-1">
              <button
                onClick={() => void handleSavePostEdit()}
                disabled={editSaving || editLoading || !editForm.title.trim()}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-amber-500 text-background hover:bg-amber-400 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {editSaving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                सहेजें
              </button>
              <button onClick={closeEditPost} disabled={editSaving} className={actionBtnCls}>
                रद्द करें
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
