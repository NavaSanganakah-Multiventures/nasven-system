"use client";
import { vartalekhFetch, buildLoginUrl } from '@/lib/api-client';
import { fetchMeResponse } from '@/lib/auth';
import { DashboardSkeleton } from '@/components/Skeleton';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

import DashboardSidebar from '@/components/DashboardSidebar';
import { useVartalekhStream } from '@/lib/useVartalekhStream';
import { articleHref } from '@/lib/utils';
import { Sparkles, Loader2 } from 'lucide-react';

export default function ManagePosts() {
  const [posts, setPosts] = useState<any[]>([]);
  const [user, setUser] = useState<any>(null);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [fixingPostId, setFixingPostId] = useState<string | null>(null);
  const [deletingPostId, setDeletingPostId] = useState<string | null>(null);
  const [previewingPostId, setPreviewingPostId] = useState<string | null>(null);
  // Search box state: the raw input debounces into searchQuery, which is
  // sent to the backend as ?q= on /dashboard/posts. (The old admin
  // "My Posts" toggle was removed: dashboard list rows carry no
  // author_id, so its client-side filter could only ever show zero
  // posts. The backend still scopes non-admins to their own posts and
  // admins see everything — deleting/editing is authorized server-side.)
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const router = useRouter();

  const fetchData = useCallback(async () => {

    setLoading(true);
    try {
      const userRes = await fetchMeResponse();

      if (userRes.ok) {
        const currentUser: any = await userRes.json();
        setUser(currentUser);
      } else {
        router.push(buildLoginUrl(window.location.pathname));
        return;
      }

      const params = new URLSearchParams();
      if (searchQuery) params.append('q', searchQuery);

      const res = await vartalekhFetch(`/dashboard/posts?${params.toString()}`, {
        headers: {}
      });

      if (res.ok) {
        const rows: any = await res.json();
        setPosts(Array.isArray(rows) ? rows : []);
      }
    } catch (e) {
      setMessage('Failed to fetch articles from node.');
    } finally {
      setLoading(false);
    }
  }, [router, searchQuery]);

  useEffect(() => {
    const id = window.setTimeout(() => { void fetchData(); }, 0);
    return () => window.clearTimeout(id);
  }, [fetchData]);

  // Debounce the search box into the ?q= query the API understands.
  useEffect(() => {
    const id = window.setTimeout(() => setSearchQuery(searchInput.trim()), 400);
    return () => window.clearTimeout(id);
  }, [searchInput]);

  // Live: post created/updated/deleted elsewhere refreshes instantly.
  useVartalekhStream((event) => {
    if (event.type.startsWith('post.')) void fetchData();
  });

  const handleAiFixSlug = async (postId: string) => {
    setFixingPostId(postId);
    setMessage('');
    
    try {
      const res = await vartalekhFetch(`/posts/${postId}/ai-fix-slug`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({})
      });

      if (res.ok) {
        const data: any = await res.json().catch(() => null);
        const baseMessage = data?.message || 'Article slug optimized and published successfully via AI!';
        setMessage(data?.newSlug ? `${baseMessage} (${data.newSlug})` : baseMessage);
        fetchData();
      } else {
        const text = await res.text().catch(() => '');
        let errMsg = text;
        try {
          const parsed = JSON.parse(text);
          if (typeof parsed?.error === 'string') errMsg = parsed.error;
          else if (parsed?.error?.message) errMsg = parsed.error.message;
        } catch {
          // keep raw text
        }
        setMessage(`AI Fix failed: ${errMsg || 'Unknown error'}`);
      }
    } catch (e) {
      setMessage('An error occurred during AI optimization.');
    } finally {
      setFixingPostId(null);
    }
  };

  const handleStatusChange = async (postId: string, newStatus: string) => {
    setMessage('');
    try {
      const res = await vartalekhFetch(`/dashboard/posts/${postId}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ status: newStatus })
      });
      if (res.ok) {
        fetchData();
      } else {
        const text = await res.text().catch(() => '');
        let errMsg = text;
        try {
          const parsed = JSON.parse(text);
          if (typeof parsed?.error === 'string') errMsg = parsed.error;
          else if (parsed?.error?.message) errMsg = parsed.error.message;
        } catch {
          // keep raw text
        }
        setMessage(`Failed to update status: ${errMsg || 'Unknown error'}`);
      }
    } catch (e) {
      setMessage('An error occurred while updating status.');
    }
  };

  // Creates a preview token and copies the full public preview URL to the
  // clipboard. Anyone holding the link can view the (unpublished) post
  // until the token expires; clipboard failures fall back to a prompt.
  const handleCreatePreviewLink = async (post: any, safeSlug: string) => {
    setPreviewingPostId(post.id);
    setMessage('');
    try {
      const res = await vartalekhFetch(`/posts/${post.id}/preview-token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        let errMsg = text;
        try {
          const parsed = JSON.parse(text);
          if (typeof parsed?.error === 'string') errMsg = parsed.error;
          else if (parsed?.error?.message) errMsg = parsed.error.message;
        } catch {
          // keep raw text
        }
        setMessage(`Preview link नहीं बन सका: ${errMsg || 'Unknown error'}`);
        return;
      }
      const data: any = await res.json().catch(() => null);
      const token = data?.token;
      if (!token) {
        setMessage('Preview link नहीं बन सका: सर्वर ने token नहीं लौटाया।');
        return;
      }
      const separator = safeSlug.includes('?') ? '&' : '?';
      const previewUrl = `${window.location.origin}${safeSlug}${separator}preview_token=${encodeURIComponent(token)}`;
      const expiryNote = data.expires_at
        ? ` (समाप्ति: ${new Date(data.expires_at).toLocaleString('en-IN')})`
        : '';
      try {
        await navigator.clipboard.writeText(previewUrl);
        setMessage(`Preview link copy हो गया${expiryNote}: ${previewUrl}`);
      } catch {
        // Clipboard unavailable/blocked: let the author copy it manually.
        window.prompt('Preview link copy करें:', previewUrl);
        setMessage(`Preview link${expiryNote}: ${previewUrl}`);
      }
    } catch (e) {
      setMessage('Preview link बनाते समय त्रुटि हुई।');
    } finally {
      setPreviewingPostId(null);
    }
  };

  const handleDeletePost = async (postId: string, title: string) => {
    if (!window.confirm(`“${title}” को हटाएँ? यह लेख स्थायी रूप से मिट जाएगा।`)) return;
    setDeletingPostId(postId);
    setMessage('');
    try {
      const res = await vartalekhFetch(`/posts/${postId}`, { method: 'DELETE', headers: {} });
      if (res.ok) {
        setMessage('लेख हटा दिया गया।');
        fetchData();
      } else {
        const text = await res.text().catch(() => '');
        let errMsg = text;
        try {
          const parsed = JSON.parse(text);
          if (typeof parsed?.error === 'string') errMsg = parsed.error;
          else if (parsed?.error?.message) errMsg = parsed.error.message;
        } catch {
          // keep raw text
        }
        setMessage(`लेख नहीं हट सका: ${errMsg || 'Unknown error'}`);
      }
    } catch (e) {
      setMessage('लेख हटाते समय त्रुटि हुई।');
    } finally {
      setDeletingPostId(null);
    }
  };


  if (loading) return <DashboardSkeleton label="लेख लोड हो रहे हैं…" />;

  return (
    <div className="min-h-screen bg-background text-foreground font-sans selection:bg-purple-200 flex flex-col md:flex-row">
      <DashboardSidebar user={user} />

      {/* Main Content */}
      <main className="flex-1 p-8 md:p-12 overflow-y-auto">
        <div className="max-w-6xl mx-auto">
          <div className="flex justify-between items-end mb-8 border-b border-line pb-4">
            <div className="flex items-center gap-6">
              <h2 className="text-3xl font-bold tracking-tight font-space">Manage Articles</h2>
            </div>
            <Link href="/" className="text-sm font-semibold text-purple-600 hover:text-purple-800 transition-colors">
              View Live Site &rarr;
            </Link>
          </div>

          <div className="mb-6">
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="शीर्षक या सामग्री से लेख खोजें…"
              aria-label="लेख खोजें"
              className="w-full sm:w-96 border border-line rounded-xl px-4 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
            />
          </div>
          
          {message && (
            <div className="mb-8 p-4 rounded-xl border border-yellow-200 bg-yellow-50 text-yellow-800 font-medium text-sm">
              <p>{message}</p>
            </div>
          )}
          
          <div className="bg-surface rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-background overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-surface-2 bg-background/50">
                    <th className="py-5 px-6 font-extrabold text-muted text-[10px] uppercase tracking-widest">Title</th>
                    <th className="py-5 px-6 font-extrabold text-muted text-[10px] uppercase tracking-widest">Author</th>
                    <th className="py-5 px-6 font-extrabold text-muted text-[10px] uppercase tracking-widest">Category</th>
                    <th className="py-5 px-6 font-extrabold text-muted text-[10px] uppercase tracking-widest">Status</th>
                    <th className="py-5 px-6 font-extrabold text-muted text-[10px] uppercase tracking-widest text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-background">
                    {posts.map(post => {
                      const safeSlug = articleHref(post);
                      return (
                        <tr key={post.id} className="hover:bg-purple-50/30 transition-colors group">
                          <td className="py-4 px-6 font-bold text-foreground group-hover:text-purple-700 transition-colors">{post.title}</td>
                          <td className="py-4 px-6">
                            <div className="flex items-center gap-2">
                              <div className="w-6 h-6 rounded-full bg-purple-100 flex items-center justify-center font-bold text-[10px] text-purple-600 border border-purple-200">
                                {post.author_name?.charAt(0)}
                              </div>
                              <span className="text-sm text-text-soft font-bold">{post.author_name}</span>
                            </div>
                          </td>
                          <td className="py-4 px-6">
                            <span className="px-3 py-1 bg-surface-2/80 text-text-soft border border-line/50 rounded-lg text-[10px] font-extrabold uppercase tracking-widest">
                              {post.category_name}
                            </span>
                          </td>
                          <td className="py-4 px-6">
                            <div className="flex flex-col items-start gap-1.5">
                              <span className={`px-3 py-1 rounded-lg text-[10px] font-extrabold uppercase tracking-widest border ${
                                post.status === 'Published' ? 'bg-green-50 text-green-600 border-green-200' :
                                post.status === 'Pending Review' ? 'bg-yellow-50 text-yellow-600 border-yellow-200' :
                                post.status === 'Rejected' ? 'bg-red-50 text-red-600 border-red-200' :
                                post.status === 'Scheduled' ? 'bg-blue-50 text-blue-600 border-blue-200' :
                                post.status === 'Needs Clarification' ? 'bg-orange-50 text-orange-600 border-orange-200' :
                                'bg-background text-text-soft border-line'
                              }`}>
                                {post.status}
                              </span>
                              {post.needs_review && (
                                <span
                                  title={post.pending_updated_at ? `अपडेट: ${new Date(post.pending_updated_at).toLocaleString('en-IN')}` : undefined}
                                  className="px-3 py-1 rounded-lg text-[10px] font-extrabold uppercase tracking-widest border bg-amber-50 text-amber-700 border-amber-200"
                                >
                                  समीक्षा लंबित
                                </span>
                              )}
                              {post.status === 'Scheduled' && post.scheduled_at && (
                                <span className="text-[11px] text-muted font-medium">
                                  {new Date(post.scheduled_at).toLocaleString('en-IN')}
                                </span>
                              )}
                              {post.status === 'Needs Clarification' && post.ai_review_reason && (
                                <span className="text-[11px] text-orange-600 font-medium max-w-[240px]">
                                  AI: {post.ai_review_reason} — सुधारकर फिर भेजें
                                </span>
                              )}
                              {post.needs_review && post.pending_ai_reason && (
                                <span className="text-[11px] text-amber-700 font-medium max-w-[240px]">
                                  संपादन AI टिप्पणी: {post.pending_ai_reason}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-4 px-6 flex items-center justify-end gap-3">
                            <a
                              href={safeSlug}
                              target="_blank"
                              className="px-4 py-2 bg-surface border border-line shadow-sm rounded-xl text-xs font-bold text-text-soft hover:text-purple-600 hover:border-purple-200 hover:shadow-md transition-all"
                            >
                              View
                            </a>
                            <button
                              onClick={() => handleCreatePreviewLink(post, safeSlug)}
                              disabled={previewingPostId === post.id}
                              title="Preview link बनाएँ और copy करें"
                              className="px-4 py-2 bg-surface border border-line shadow-sm rounded-xl text-xs font-bold text-text-soft hover:text-purple-600 hover:border-purple-200 hover:shadow-md transition-all disabled:opacity-50"
                            >
                              {previewingPostId === post.id ? '…' : 'Preview link'}
                            </button>
                            <Link
                              href={`/dashboard/write?id=${post.id}`}
                              className="px-4 py-2 bg-purple-50 border border-purple-100 shadow-sm rounded-xl text-xs font-bold text-purple-600 hover:bg-purple-600 hover:text-accent-contrast transition-all"
                            >
                              Edit
                            </Link>
                            <button
                              onClick={() => handleDeletePost(post.id, post.title)}
                              disabled={deletingPostId === post.id}
                              className="px-4 py-2 bg-red-50 border border-red-100 shadow-sm rounded-xl text-xs font-bold text-red-600 hover:bg-red-600 hover:text-accent-contrast transition-all disabled:opacity-50"
                            >
                              {deletingPostId === post.id ? '…' : 'Delete'}
                            </button>

                        {(user?.isSuperAdmin) && (
                          <div className="flex gap-2">
                            <button
                              onClick={() => handleAiFixSlug(post.id)}
                              disabled={fixingPostId === post.id}
                              className="flex items-center gap-1 px-3 py-2 bg-indigo-50 text-indigo-600 border border-indigo-100 rounded-xl text-[10px] font-black uppercase tracking-tighter hover:bg-indigo-600 hover:text-accent-contrast transition-all shadow-sm disabled:opacity-50"
                              title="AI Optimize Slug & Publish"
                            >
                              {fixingPostId === post.id ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
                              AI Fix
                            </button>
                            {post.status !== 'Published' && (
                              <button 
                                onClick={() => handleStatusChange(post.id, 'Published')}
                                className="px-4 py-2 bg-green-50 text-green-600 border border-green-100 rounded-xl text-xs font-bold hover:bg-green-600 hover:text-accent-contrast transition-all shadow-sm hover:shadow-[0_4px_12px_rgba(22,163,74,0.2)]"
                              >
                                Approve
                              </button>
                            )}
                            {post.status !== 'Rejected' && (
                              <button 
                                onClick={() => handleStatusChange(post.id, 'Rejected')}
                                className="px-4 py-2 bg-red-50 text-red-600 border border-red-100 rounded-xl text-xs font-bold hover:bg-red-600 hover:text-accent-contrast transition-all shadow-sm hover:shadow-[0_4px_12px_rgba(220,38,38,0.2)]"
                              >
                                Reject
                              </button>
                            )}
                          </div>
                          )}
                          </td>
                        </tr>
                      );
                    })}
                  {posts.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-12 text-center text-muted font-medium">
                        {searchQuery ? (
                          <p>इस खोज के लिए कोई लेख नहीं मिला।</p>
                        ) : (
                          <div>
                            <p className="mb-4">अभी आपका कोई लेख नहीं है</p>
                            <Link href="/dashboard/write" className="inline-block px-5 py-2.5 bg-foreground text-accent-contrast rounded-xl text-sm font-bold hover:bg-purple-600 transition-all">पहला लेख लिखें</Link>
                          </div>
                        )}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
