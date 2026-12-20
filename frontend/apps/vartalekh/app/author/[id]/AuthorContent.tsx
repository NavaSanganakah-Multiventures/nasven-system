"use client";

// Server-fetched author page (Phase 2): data arrives fully rendered from
// the route's server component — no second client-side fetch of the same
// /authors/:id payload the metadata fetch already made. The Follow button
// needs client interactivity (auth token lives in localStorage), so this
// presentational component is a client island; the initial follower state
// comes from props and is refreshed for signed-in viewers on mount.
import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import Footer from '@/components/Footer';
import { useAuth } from '@/components/AuthProvider';
import { buildLoginUrl, getAuthorDetail, setAuthorFollow } from '@/lib/api-client';
import { sanitizeHtml } from '@/lib/sanitizeHtml';
import { articleHref } from '@/lib/utils';

function initialFollowerCount(author: any): number {
  if (typeof author?.follower_count === 'number') return author.follower_count;
  if (typeof author?.followers_count === 'number') return author.followers_count;
  return 0;
}

export default function AuthorContent({ author, posts }: { author: any; posts: any[] }) {
  const { user, isLoggedIn, isAuthReady } = useAuth();
  const authorId = author?.id != null && author.id !== '' ? String(author.id) : author?.username ? String(author.username) : '';

  const [following, setFollowing] = useState(Boolean(author?.following_by_me));
  const [followerCount, setFollowerCount] = useState<number>(() => initialFollowerCount(author));
  const [followBusy, setFollowBusy] = useState(false);

  // Sync when navigating between authors with this component instance reused
  // (React's adjust-state-during-render pattern; the page cannot pass a key).
  const [prevAuthorId, setPrevAuthorId] = useState(authorId);
  if (authorId !== prevAuthorId) {
    setPrevAuthorId(authorId);
    setFollowing(Boolean(author?.following_by_me));
    setFollowerCount(initialFollowerCount(author));
  }

  // The server payload is fetched unauthenticated, so following_by_me is
  // only meaningful after a signed-in client refetch.
  useEffect(() => {
    if (!isAuthReady || !isLoggedIn || !authorId) return;
    let cancelled = false;
    getAuthorDetail(authorId)
      .then(async (res) => {
        if (cancelled || !res.ok) return;
        const data: any = await res.json().catch(() => null);
        const fresh = data?.author || data;
        if (!fresh || cancelled) return;
        if (typeof fresh.follower_count === 'number') setFollowerCount(fresh.follower_count);
        else if (typeof fresh.followers_count === 'number') setFollowerCount(fresh.followers_count);
        setFollowing(Boolean(fresh.following_by_me));
      })
      .catch(() => {
        /* keep prop-derived state */
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthReady, isLoggedIn, authorId]);

  const redirectToLogin = useCallback(() => {
    if (typeof window !== 'undefined') {
      window.location.href = buildLoginUrl(`${window.location.pathname}${window.location.search}`);
    }
  }, []);

  const handleFollow = async () => {
    if (!authorId || followBusy) return;
    if (!isLoggedIn) {
      redirectToLogin();
      return;
    }
    setFollowBusy(true);
    try {
      const res = await setAuthorFollow(authorId, !following);
      if (res.status === 401) {
        redirectToLogin();
        return;
      }
      if (!res.ok) return;
      const data: any = await res.json().catch(() => null);
      if (typeof data?.following === 'boolean') setFollowing(data.following);
      else setFollowing((v) => !v);
      if (typeof data?.follower_count === 'number') setFollowerCount(data.follower_count);
      else if (typeof data?.followers_count === 'number') setFollowerCount(data.followers_count);
    } catch {
      /* keep current state */
    } finally {
      setFollowBusy(false);
    }
  };

  if (!author) return <div className="min-h-screen flex items-center justify-center">Author not found.</div>;

  const isOwnProfile = Boolean(user?.id && authorId && String(user.id) === authorId);

  return (
    <div className="min-h-screen bg-background text-foreground font-sans selection:bg-purple-200">
      <header className="border-b border-line sticky top-0 bg-surface/80 backdrop-blur-md z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex justify-between items-center">
          <Link href="/">
            <h1 className="text-2xl font-bold tracking-tight font-space">
              Varta<span className="text-purple-600">Lekh</span>
            </h1>
          </Link>
          <nav className="hidden md:flex gap-6 font-medium text-sm text-text-soft">
            <Link href="/" className="hover:text-purple-600 transition-colors">Home</Link>
            <Link href="/dashboard" className="hover:text-purple-600 transition-colors">Dashboard</Link>
          </nav>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="bg-surface p-12 border border-surface-2 shadow-sm rounded-3xl mb-16 text-center">
          <div className="w-32 h-32 bg-purple-50 text-purple-700 rounded-full flex items-center justify-center text-6xl font-bold mx-auto mb-6">
            {(author.name?.charAt(0) || '?').toUpperCase()}
          </div>
          <h1 className="text-4xl md:text-5xl font-bold text-foreground font-space tracking-tight">{author.name}</h1>
          {author.username && (
            <p className="text-purple-600 mt-2 font-bold">@{author.username}</p>
          )}
          {author.bio ? (
            <p className="text-muted mt-4 font-medium leading-relaxed max-w-2xl mx-auto">{author.bio}</p>
          ) : (
            <p className="text-muted mt-4 font-semibold">Author Profile</p>
          )}
          {authorId && !isOwnProfile && (
            <div className="mt-6 flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={() => void handleFollow()}
                disabled={followBusy}
                aria-pressed={following}
                className={`px-8 py-3 rounded-full text-sm font-black uppercase tracking-widest transition-all disabled:opacity-60 disabled:cursor-not-allowed ${following ? 'bg-purple-600 text-accent-contrast hover:bg-purple-700' : 'bg-foreground text-accent-contrast hover:bg-purple-600'}`}
              >
                {following ? 'फ़ॉलो कर रहे हैं' : 'फ़ॉलो करें'}
              </button>
              <p className="text-sm font-bold text-muted">
                {new Intl.NumberFormat('hi-IN').format(followerCount)} फ़ॉलोअर्स
              </p>
            </div>
          )}
        </div>

        <section>
          <div className="flex justify-between items-end mb-8 border-b border-line pb-4">
            <h2 className="text-2xl font-bold tracking-tight font-space">Published Articles</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {posts.map((post: any, i: number) => (
              <article key={post.id} className="group flex flex-col bg-surface rounded-2xl shadow-sm hover:shadow-md transition-shadow border border-surface-2 overflow-hidden">
                <Link href={articleHref(post)} className="block relative h-56 w-full overflow-hidden bg-surface-2">
                  {post.cover_image_url ? (
                    <Image src={post.cover_image_url} alt={post.title} fill sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw" className="object-cover transition-transform duration-500 group-hover:scale-105" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-purple-50 text-purple-300">
                      <span className="font-space font-bold text-6xl opacity-30">{i + 1}</span>
                    </div>
                  )}
                </Link>
                <div className="flex-1 flex flex-col p-6">
                  <div className="mb-3 flex justify-between items-center pb-2">
                    <span className="text-xs font-semibold text-purple-600 uppercase tracking-wide">
                      {post.category_name}
                    </span>
                  </div>
                  <h3 className="text-xl font-bold mb-3 font-space leading-snug group-hover:text-purple-600 transition-colors">
                    <Link href={articleHref(post)}>
                      {post.title}
                    </Link>
                  </h3>
                  <div 
                    className="text-text-soft line-clamp-3 mb-4 text-sm"
                    dangerouslySetInnerHTML={{ __html: sanitizeHtml(post.excerpt ?? post.content ?? '') }}
                  />
                </div>
              </article>
            ))}
            {posts.length === 0 && (
              <div className="col-span-full py-20 text-center bg-surface rounded-2xl border border-surface-2 shadow-sm">
                <p className="text-lg font-medium text-muted font-space">इस लेखक के अभी कोई लेख प्रकाशित नहीं हुए हैं।</p>
              </div>
            )}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
