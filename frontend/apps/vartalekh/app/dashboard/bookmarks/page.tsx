"use client";
import { vartalekhFetch, buildLoginUrl } from '@/lib/api-client';
import { fetchMeResponse } from '@/lib/auth';
import { DashboardSkeleton } from '@/components/Skeleton';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

import DashboardSidebar from '@/components/DashboardSidebar';
import { articleHref } from '@/lib/utils';

const LIMIT = 20;

function formatDate(value: any): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function Bookmarks() {
  const [posts, setPosts] = useState<any[]>([]);
  const [user, setUser] = useState<any>(null);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [removingPostId, setRemovingPostId] = useState<string | null>(null);
  const router = useRouter();

  // GET /bookmarks?page=&limit= returns a raw array of bookmarked posts
  // (same slim row shape as dashboard posts). There is no total count, so
  // "next" is enabled while a full page comes back.
  const fetchBookmarks = useCallback(async (pageToFetch: number) => {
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

      const res = await vartalekhFetch(`/bookmarks?page=${pageToFetch}&limit=${LIMIT}`, {
        headers: {}
      });

      if (res.ok) {
        const data: any = await res.json();
        setPosts(Array.isArray(data) ? data : Array.isArray(data?.posts) ? data.posts : []);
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
        setMessage(`सहेजे लेख नहीं मिल सके: ${errMsg || 'Unknown error'}`);
      }
    } catch (e) {
      setMessage('सहेजे लेख लोड नहीं हो सके।');
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    const id = window.setTimeout(() => { void fetchBookmarks(page); }, 0);
    return () => window.clearTimeout(id);
  }, [fetchBookmarks, page]);

  const handleRemoveBookmark = async (postId: string) => {
    setRemovingPostId(postId);
    setMessage('');
    try {
      const res = await vartalekhFetch(`/posts/${postId}/bookmark`, {
        method: 'DELETE',
        headers: {}
      });
      if (res.ok) {
        setMessage('सहेजा लेख हटा दिया गया।');
        // If this was the last row of a later page, step back a page.
        if (posts.length <= 1 && page > 1) {
          setPage(page - 1);
        } else {
          void fetchBookmarks(page);
        }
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
        setMessage(`सहेजा लेख नहीं हट सका: ${errMsg || 'Unknown error'}`);
      }
    } catch (e) {
      setMessage('सहेजा लेख हटाते समय त्रुटि हुई।');
    } finally {
      setRemovingPostId(null);
    }
  };

  if (loading) return <DashboardSkeleton label="सहेजे लेख लोड हो रहे हैं…" />;

  return (
    <div className="min-h-screen bg-background text-foreground font-sans selection:bg-purple-200 flex flex-col md:flex-row">
      <DashboardSidebar user={user} />

      {/* Main Content */}
      <main className="flex-1 p-8 md:p-12 overflow-y-auto">
        <div className="max-w-6xl mx-auto">
          <div className="flex justify-between items-end mb-8 border-b border-line pb-4">
            <div className="flex items-center gap-6">
              <h2 className="text-3xl font-bold tracking-tight font-space">Saved Articles / सहेजे लेख</h2>
            </div>
            <Link href="/" className="text-sm font-semibold text-purple-600 hover:text-purple-800 transition-colors">
              View Live Site &rarr;
            </Link>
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
                    <th className="py-5 px-6 font-extrabold text-muted text-[10px] uppercase tracking-widest">Date</th>
                    <th className="py-5 px-6 font-extrabold text-muted text-[10px] uppercase tracking-widest text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-background">
                  {posts.map(post => {
                    const href = articleHref(post);
                    return (
                      <tr key={post.id} className="hover:bg-purple-50/30 transition-colors group">
                        <td className="py-4 px-6 font-bold text-foreground group-hover:text-purple-700 transition-colors">
                          <a href={href} target="_blank" rel="noopener noreferrer" className="hover:underline">
                            {post.title}
                          </a>
                        </td>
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
                        <td className="py-4 px-6 text-sm text-text-soft font-medium whitespace-nowrap">
                          {formatDate(post.published_at || post.created_at || post.updated_at)}
                        </td>
                        <td className="py-4 px-6 flex items-center justify-end gap-3">
                          <a
                            href={href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-4 py-2 bg-surface border border-line shadow-sm rounded-xl text-xs font-bold text-text-soft hover:text-purple-600 hover:border-purple-200 hover:shadow-md transition-all"
                          >
                            View
                          </a>
                          <button
                            onClick={() => handleRemoveBookmark(post.id)}
                            disabled={removingPostId === post.id}
                            className="px-4 py-2 bg-red-50 border border-red-100 shadow-sm rounded-xl text-xs font-bold text-red-600 hover:bg-red-600 hover:text-accent-contrast transition-all disabled:opacity-50"
                          >
                            {removingPostId === post.id ? '…' : 'Remove'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {posts.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-12 text-center text-muted font-medium">
                        <div>
                          <p className="mb-4">अभी कोई लेख सहेजा नहीं गया है</p>
                          <Link href="/" className="inline-block px-5 py-2.5 bg-foreground text-accent-contrast rounded-xl text-sm font-bold hover:bg-purple-600 transition-all">लेख खोजें</Link>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="mt-6 flex items-center justify-between">
            <button
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page <= 1 || loading}
              className="px-5 py-2.5 bg-surface border border-line shadow-sm rounded-xl text-sm font-bold text-text-soft hover:text-purple-600 hover:border-purple-200 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              पिछला
            </button>
            <span className="text-sm text-muted font-medium">पृष्ठ {page}</span>
            <button
              onClick={() => setPage(p => p + 1)}
              disabled={posts.length < LIMIT || loading}
              className="px-5 py-2.5 bg-surface border border-line shadow-sm rounded-xl text-sm font-bold text-text-soft hover:text-purple-600 hover:border-purple-200 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              अगला
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
