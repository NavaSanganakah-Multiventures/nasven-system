"use client";
import { vartalekhFetch, buildLoginUrl } from '@/lib/api-client';
import { fetchMeResponse } from '@/lib/auth';
import { DashboardSkeleton } from '@/components/Skeleton';
import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import DashboardSidebar from '@/components/DashboardSidebar';
import { slugify, articleHref } from '@/lib/utils';
import {
  BadgeCheck, FileText, ShieldAlert, Clock3, XCircle,
  Send, Loader2, UserPlus, Edit3, Eye, CheckCircle,
  PlusCircle
} from 'lucide-react';

export default function ArtistDashboardPage() {
  const [user, setUser] = useState<any>(null);
  const [summary, setSummary] = useState<any>(null);
  const [myPosts, setMyPosts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  // Username state
  const [showUsernameForm, setShowUsernameForm] = useState(false);
  const [usernameInput, setUsernameInput] = useState('');
  const [savingUsername, setSavingUsername] = useState(false);
  const [usernameMsg, setUsernameMsg] = useState('');

  // Post creation state
  const [showPostForm, setShowPostForm] = useState(false);
  const [postTitle, setPostTitle] = useState('');
  const [postSlug, setPostSlug] = useState('');
  const [postContent, setPostContent] = useState('');
  const [postCategory, setPostCategory] = useState('');
  const [postCover, setPostCover] = useState('');
  const [submittingPost, setSubmittingPost] = useState(false);
  const [postMsg, setPostMsg] = useState('');

  const fetchData = useCallback(async () => {

    try {
      const [meRes, summaryRes, postsRes, catRes] = await Promise.all([
        fetchMeResponse(),
        vartalekhFetch('/dashboard/artist/summary', { headers: {} }),
        vartalekhFetch('/dashboard/artist/posts', { headers: {} }),
        vartalekhFetch('/categories')
      ]);

      if (!meRes.ok) return router.push(buildLoginUrl(window.location.pathname));
      setUser(await meRes.json());
      if (summaryRes.ok) setSummary(await summaryRes.json());
      if (postsRes.ok) setMyPosts(await postsRes.json());
      if (catRes.ok) setCategories(await catRes.json());
    } catch (e) {
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    const id = window.setTimeout(() => { void fetchData(); }, 0);
    return () => window.clearTimeout(id);
  }, [fetchData]);

  const handleSaveUsername = async () => {
    if (!usernameInput.trim()) return;
    setSavingUsername(true); setUsernameMsg('');

    try {
      const res = await vartalekhFetch('/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: usernameInput.toLowerCase().replace(/\s+/g, '')
        })
      });
      if (res.ok) {
        setUsernameMsg('Username created successfully!');
        setShowUsernameForm(false);
        fetchData();
      } else if (res.status === 409) {
        setUsernameMsg('यह username पहले से लिया जा चुका है। कृपया दूसरा चुनें।');
      } else {
        const err = await res.json().catch(() => null);
        setUsernameMsg(err?.error || 'Failed to save username');
      }
    } catch {
      setUsernameMsg('An error occurred');
    } finally {
      setSavingUsername(false);
    }
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingPost(true); setPostMsg('');

    try {
      const res = await vartalekhFetch('/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: postTitle,
          slug: postSlug || slugify(postTitle),
          content: postContent,
          category_id: postCategory,
          cover_image_url: postCover || null
        })
      });
      if (res.ok) {
        setPostMsg('Post created successfully!');
        setPostTitle(''); setPostSlug(''); setPostContent(''); setPostCategory(''); setPostCover('');
        setShowPostForm(false);
        fetchData();
      } else {
        const err = await res.text();
        let msg = 'Failed to create post';
        try { const j = JSON.parse(err); msg = j.error || j.moderation?.reason || msg; } catch {}
        setPostMsg(`Error: ${msg}`);
      }
    } catch {
      setPostMsg('An error occurred');
    } finally {
      setSubmittingPost(false);
    }
  };

  const needsUsername = user && !user.username;
  const postMap: Record<string, number> = {};
  for (const row of summary?.posts || []) postMap[row.status] = Number(row.count || 0);
  const artistStatus = summary?.user?.artist_status || user?.artist_status || 'none';
  const accountStatus = summary?.user?.account_status || user?.account_status || 'active';

  if (loading) return <DashboardSkeleton label="आर्टिस्ट डैशबोर्ड लोड हो रहा है…" />;

  return (
    <div className="min-h-screen bg-background flex flex-col md:flex-row">
      <DashboardSidebar user={user} />
      <main className="flex-1 p-6 md:p-10 overflow-y-auto">
        <div className="max-w-6xl mx-auto space-y-6">

          {/* Header */}
          <div className="bg-surface border rounded-3xl p-8 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h1 className="text-3xl font-extrabold flex items-center gap-3">
                <BadgeCheck className="text-purple-600" /> Artist Dashboard
              </h1>
              <p className="text-text-soft mt-2">
                Welcome back, {user?.name}. {user?.username ? `@${user.username}` : ''}
              </p>
            </div>
            <div className="flex gap-3">
              <Link href="/dashboard/write" className="flex items-center gap-2 px-5 py-3 bg-purple-600 text-accent-contrast rounded-xl font-bold text-sm hover:bg-purple-700 transition-all shadow-sm">
                <Edit3 size={16} /> Full Editor
              </Link>
              <Link href="/dashboard/profile" className="flex items-center gap-2 px-5 py-3 bg-surface-2 text-text-soft rounded-xl font-bold text-sm hover:bg-line transition-all">
                <UserPlus size={16} /> Profile
              </Link>
            </div>
          </div>

          {/* Username Setup Banner */}
          {needsUsername && !showUsernameForm && (
            <div className="bg-gradient-to-r from-purple-600 to-indigo-600 rounded-2xl p-6 text-accent-contrast shadow-lg">
              <div className="flex items-start gap-4">
                <div className="p-3 bg-surface/20 rounded-xl"><UserPlus size={24} /></div>
                <div className="flex-1">
                  <h3 className="text-lg font-bold">Create Your Artist Identity</h3>
                  <p className="text-accent-contrast/80 text-sm mt-1">
                    Apna unique username set karein. Yahi aapki public identity hogi (@username).
                  </p>
                  <button
                    onClick={() => setShowUsernameForm(true)}
                    className="mt-4 px-6 py-2.5 bg-surface text-purple-700 rounded-xl font-bold text-sm hover:bg-purple-50 transition-all inline-flex items-center gap-2"
                  >
                    <UserPlus size={16} /> Create Username
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Username Form */}
          {showUsernameForm && (
            <div className="bg-surface border rounded-2xl p-6 shadow-sm">
              <h3 className="font-bold text-lg mb-4 flex items-center gap-2"><UserPlus size={20} className="text-purple-600" /> Choose Your Username</h3>
              <div className="flex gap-3">
                <div className="relative flex-1">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted font-mono text-sm">@</span>
                  <input
                    type="text"
                    value={usernameInput}
                    onChange={e => setUsernameInput(e.target.value.toLowerCase().replace(/\s+/g, '').replace(/[^a-z0-9_-]/g, ''))}
                    placeholder="your-artist-name"
                    className="w-full pl-8 pr-4 py-3 border border-line-strong rounded-xl focus:ring-2 focus:ring-purple-500 outline-none font-mono text-sm"
                    maxLength={30}
                  />
                </div>
                <button onClick={handleSaveUsername} disabled={savingUsername || !usernameInput.trim()}
                  className="px-6 py-3 bg-purple-600 text-accent-contrast rounded-xl font-bold text-sm hover:bg-purple-700 disabled:opacity-50 transition-all flex items-center gap-2">
                  {savingUsername ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle size={16} />}
                  Save
                </button>
              </div>
              {usernameMsg && (
                <p className={`mt-3 text-sm font-medium ${usernameMsg.includes('success') ? 'text-green-600' : 'text-red-600'}`}>
                  {usernameMsg}
                </p>
              )}
            </div>
          )}

          {/* Quick Post Creation */}
          {!showPostForm ? (
            <button onClick={() => setShowPostForm(true)}
              className="w-full border-2 border-dashed border-line-strong rounded-2xl p-8 text-muted hover:border-purple-400 hover:text-purple-600 hover:bg-purple-50/30 transition-all flex items-center justify-center gap-3 group">
              <PlusCircle size={28} className="group-hover:scale-110 transition-transform" />
              <span className="font-bold text-lg">Write a New Post</span>
            </button>
          ) : (
            <div className="bg-surface border rounded-2xl p-6 md:p-8 shadow-sm">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-bold flex items-center gap-2"><FileText size={20} className="text-purple-600" /> New Post</h3>
                <button onClick={() => { setShowPostForm(false); setPostMsg(''); }}
                  className="text-sm text-muted hover:text-text-soft font-medium">Cancel</button>
              </div>
              <form onSubmit={handleCreatePost} className="space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-bold text-text-soft mb-1">Title *</label>
                    <input type="text" required value={postTitle}
                      onChange={e => { setPostTitle(e.target.value); if (!postSlug) setPostSlug(slugify(e.target.value)); }}
                      className="w-full px-4 py-3 border border-line-strong rounded-xl focus:ring-2 focus:ring-purple-500 outline-none font-medium text-sm"
                      placeholder="Article title..." />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-text-soft mb-1">URL Slug</label>
                    <input type="text" value={postSlug} onChange={e => setPostSlug(e.target.value)}
                      className="w-full px-4 py-3 border border-line-strong rounded-xl focus:ring-2 focus:ring-purple-500 outline-none font-mono text-sm bg-background"
                      placeholder="article-url-slug" />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-bold text-text-soft mb-1">Category *</label>
                  <select required value={postCategory} onChange={e => setPostCategory(e.target.value)}
                    className="w-full px-4 py-3 border border-line-strong rounded-xl focus:ring-2 focus:ring-purple-500 outline-none text-sm">
                    <option value="">Select category</option>
                    {categories.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-bold text-text-soft mb-1">Cover Image URL (optional)</label>
                  <input type="url" value={postCover} onChange={e => setPostCover(e.target.value)}
                    className="w-full px-4 py-3 border border-line-strong rounded-xl focus:ring-2 focus:ring-purple-500 outline-none text-sm"
                    placeholder="https://picsum.photos/seed/article/1200/630" />
                </div>
                <div>
                  <label className="block text-sm font-bold text-text-soft mb-1">Content *</label>
                  <textarea required rows={10} value={postContent} onChange={e => setPostContent(e.target.value)}
                    className="w-full px-4 py-3 border border-line-strong rounded-xl focus:ring-2 focus:ring-purple-500 outline-none font-medium text-sm resize-y"
                    placeholder="Write your article content here... (HTML supported)" />
                </div>
                {postMsg && (
                  <div className={`p-4 rounded-xl text-sm font-medium border ${postMsg.includes('success') ? 'bg-green-50 text-green-700 border-green-200' : postMsg.includes('Error') ? 'bg-red-50 text-red-700 border-red-200' : 'bg-amber-50 text-amber-700 border-amber-200'}`}>
                    {postMsg}
                  </div>
                )}
                <button type="submit" disabled={submittingPost}
                  className="w-full flex items-center justify-center gap-2 bg-foreground text-accent-contrast py-3.5 px-4 rounded-xl hover:bg-purple-600 font-bold text-sm transition-all disabled:opacity-50 shadow-sm">
                  {submittingPost ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
                  {submittingPost ? 'Publishing...' : 'Publish Post'}
                </button>
              </form>
            </div>
          )}

          {/* Stats Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card title="Artist Status" value={artistStatus} icon={BadgeCheck} tone="purple" />
            <Card title="Account" value={accountStatus} icon={ShieldAlert} tone={accountStatus === 'blocked' ? 'red' : 'green'} />
            <Card title="Violations" value={String(summary?.user?.violation_count || 0)} icon={XCircle} tone="red" />
            <Card title="Pending Review" value={String(postMap['Pending Review'] || 0)} icon={Clock3} tone="yellow" />
          </div>

          {/* My Posts */}
          <div className="bg-surface border rounded-2xl shadow-sm overflow-hidden">
            <div className="p-6 border-b border-surface-2 flex items-center justify-between">
              <h2 className="font-bold text-lg flex items-center gap-2"><FileText size={18} className="text-purple-600" /> My Posts</h2>
              <Link href="/dashboard/posts" className="text-sm font-bold text-purple-600 hover:text-purple-800 transition-colors">Manage All →</Link>
            </div>
            {myPosts.length === 0 ? (
              <div className="p-12 text-center text-muted">
                <FileText size={40} className="mx-auto mb-3 opacity-30" />
                <p className="font-medium">No posts yet. Create your first post above!</p>
              </div>
            ) : (
              <div className="divide-y divide-background">
                {myPosts.map((post: any) => (
                  <div key={post.id} className="px-6 py-4 flex items-center justify-between hover:bg-purple-50/30 transition-colors group">
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-foreground truncate group-hover:text-purple-700 transition-colors">{post.title}</p>
                      <div className="flex items-center gap-3 mt-1">
                        <span className="text-xs text-muted">{post.category_name}</span>
                        <span className={`text-[10px] font-extrabold uppercase tracking-widest px-2 py-0.5 rounded-full border ${
                          post.status === 'Published' ? 'bg-green-50 text-green-600 border-green-200' :
                          post.status === 'Pending Review' ? 'bg-yellow-50 text-yellow-600 border-yellow-200' :
                          post.status === 'Rejected' ? 'bg-red-50 text-red-600 border-red-200' :
                          'bg-background text-text-soft border-line'
                        }`}>{post.status}</span>
                      </div>
                    </div>
                    <div className="flex gap-2 ml-4">
                      {post.slug && (
                        <a href={articleHref(post)} target="_blank"
                          className="p-2 text-muted hover:text-purple-600 hover:bg-purple-50 rounded-lg transition-all" title="View">
                          <Eye size={16} />
                        </a>
                      )}
                      <Link href={`/dashboard/write?id=${post.id}`}
                        className="p-2 text-muted hover:text-purple-600 hover:bg-purple-50 rounded-lg transition-all" title="Edit">
                        <Edit3 size={16} />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Verification Notice */}
          {artistStatus !== 'approved' && (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 text-amber-900 text-sm">
              <p className="font-semibold flex items-center gap-2"><Clock3 size={16} /> Verification {artistStatus === 'pending' ? 'Pending' : 'Required'}</p>
              <p className="mt-1">
                {artistStatus === 'pending'
                  ? 'Aapki artist verification abhi review mein hai — admin ke approve karne tak intezaar karein.'
                  : artistStatus === 'rejected'
                    ? 'Aapka artist application reject ho gaya hai. Naye application ke liye neeche link se phir apply karein.'
                    : 'Aapne abhi artist verification ke liye apply nahi kiya hai.'}
              </p>
              {(artistStatus === 'none' || artistStatus === 'rejected') && (
                <Link href="/dashboard/artist" className="inline-flex mt-3 text-amber-900 font-semibold underline">Apply for Verification</Link>
              )}
            </div>
          )}

          {/* Blocked Notice */}
          {accountStatus === 'blocked' && (
            <div className="bg-red-50 border border-red-200 rounded-2xl p-5 text-red-700 text-sm">
              <p className="font-semibold flex items-center gap-2"><ShieldAlert size={16} /> Account Blocked</p>
              <p className="mt-1">Policy violations ki vajah se account block kar diya gaya hai. Admin se contact karein.</p>
            </div>
          )}

        </div>
      </main>
    </div>
  );
}

function Card({ title, value, icon: Icon, tone }: any) {
  const tones: any = {
    purple: 'bg-purple-100 text-purple-700',
    red: 'bg-red-100 text-red-700',
    green: 'bg-green-100 text-green-700',
    yellow: 'bg-yellow-100 text-yellow-700'
  };
  return (
    <div className="bg-surface rounded-2xl border p-4 md:p-5 flex items-center gap-4 shadow-sm">
      <div className={`p-3 rounded-xl ${tones[tone] || tones.purple}`}><Icon size={20} /></div>
      <div className="min-w-0">
        <p className="text-[10px] text-muted uppercase tracking-wider font-bold">{title}</p>
        <p className="font-bold text-lg capitalize truncate">{value}</p>
      </div>
    </div>
  );
}
