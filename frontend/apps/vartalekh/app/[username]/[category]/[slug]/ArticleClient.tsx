"use client";

import { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion, useScroll, useSpring } from 'motion/react';
import {
  Share2,
  MessageCircle,
  Twitter,
  Link as LinkIcon,
  Clock,
  Calendar,
  ArrowLeft,
  ChevronRight,
  Eye,
  Heart,
  Bookmark,
  Trash2
} from 'lucide-react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { useAuth } from '@/components/AuthProvider';
import {
  buildLoginUrl,
  recordPostView,
  togglePostLike,
  setPostBookmark,
  getAuthorDetail,
  setAuthorFollow,
  getPostComments,
  createPostComment,
  deletePostComment,
  type VartalekhPostComment,
} from '@/lib/api-client';
import { sanitizeHtml } from '@/lib/sanitizeHtml';
import { articleHref, htmlToPlainText, postExcerpt } from '@/lib/utils';

function formatHindiCount(value: unknown): string {
  const n = typeof value === 'number' && Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('hi-IN').format(n);
}

function formatCommentDate(value: unknown): string {
  if (typeof value !== 'string' || !value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('hi-IN', { month: 'long', day: 'numeric', year: 'numeric' });
}

export default function ArticleClient({ initialPost, relatedPosts = [] }: { initialPost: any; relatedPosts?: any[] }) {
  const post = initialPost;
  const [copied, setCopied] = useState(false);
  const { user, isLoggedIn, isAuthReady } = useAuth();

  const postId = post?.id != null ? String(post.id) : '';
  const authorId = post?.author_id != null && post.author_id !== '' ? String(post.author_id) : '';

  // Engagement state — null-safe defaults for older API payloads/mocks.
  const [viewCount, setViewCount] = useState<number>(post?.view_count ?? 0);
  const [likeCount, setLikeCount] = useState<number>(post?.like_count ?? 0);
  const [liked, setLiked] = useState<boolean>(Boolean(post?.viewer_liked));
  const [bookmarked, setBookmarked] = useState<boolean>(Boolean(post?.bookmarked_by_me));
  const [likeBusy, setLikeBusy] = useState(false);
  const [bookmarkBusy, setBookmarkBusy] = useState(false);
  const [following, setFollowing] = useState(false);
  const [followerCount, setFollowerCount] = useState<number>(0);
  const [followBusy, setFollowBusy] = useState(false);

  // Comments state.
  const [comments, setComments] = useState<VartalekhPostComment[]>([]);
  const [commentsLoaded, setCommentsLoaded] = useState(false);
  const [commentsError, setCommentsError] = useState(false);
  const [commentBody, setCommentBody] = useState('');
  const [commentSubmitting, setCommentSubmitting] = useState(false);
  const [commentNotice, setCommentNotice] = useState('');
  const [commentError, setCommentError] = useState('');
  const [replyToId, setReplyToId] = useState<string | null>(null);
  const [replyBody, setReplyBody] = useState('');
  const [replySubmitting, setReplySubmitting] = useState(false);
  const [replyError, setReplyError] = useState('');

  const redirectToLogin = useCallback(() => {
    if (typeof window !== 'undefined') {
      window.location.href = buildLoginUrl(`${window.location.pathname}${window.location.search}`);
    }
  }, []);

  // Record exactly one view per article mount (server dedupes repeats).
  const viewedRef = useRef(false);
  useEffect(() => {
    if (!postId || viewedRef.current) return;
    viewedRef.current = true;
    recordPostView(postId)
      .then(async (res) => {
        if (!res.ok) return;
        const data: any = await res.json().catch(() => null);
        if (typeof data?.view_count === 'number') setViewCount(data.view_count);
        else setViewCount((c) => c + 1);
      })
      .catch(() => {
        /* fire-and-forget: stay silent on failure */
      });
  }, [postId]);

  const fetchComments = useCallback(async (): Promise<{ list: any[] | null; error: boolean }> => {
    if (!postId) return { list: [], error: false };
    try {
      const res = await getPostComments(postId, 1, 100);
      if (!res.ok) return { list: null, error: true };
      const data: any = await res.json().catch(() => null);
      const list = Array.isArray(data)
        ? data
        : Array.isArray(data?.comments)
          ? data.comments
          : Array.isArray(data?.data)
            ? data.data
            : [];
      return { list: list.filter((c: any) => c && c.id != null), error: false };
    } catch {
      return { list: null, error: true };
    }
  }, [postId]);

  const loadComments = useCallback(() => {
    return fetchComments().then(({ list, error }) => {
      if (error || !list) setCommentsError(true);
      else {
        setComments(list);
        setCommentsError(false);
      }
      setCommentsLoaded(true);
    });
  }, [fetchComments]);

  useEffect(() => {
    let cancelled = false;
    fetchComments().then(({ list, error }) => {
      if (cancelled) return;
      if (error || !list) setCommentsError(true);
      else {
        setComments(list);
        setCommentsError(false);
      }
      setCommentsLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, [fetchComments]);

  // Author follow state comes from the author payload (follower_count /
  // following_by_me); the article payload does not carry it.
  useEffect(() => {
    if (!isAuthReady || !isLoggedIn || !authorId) return;
    let cancelled = false;
    getAuthorDetail(authorId)
      .then(async (res) => {
        if (cancelled || !res.ok) return;
        const data: any = await res.json().catch(() => null);
        const author = data?.author || data;
        if (!author || cancelled) return;
        if (typeof author.follower_count === 'number') setFollowerCount(author.follower_count);
        else if (typeof author.followers_count === 'number') setFollowerCount(author.followers_count);
        setFollowing(Boolean(author.following_by_me));
      })
      .catch(() => {
        /* keep defaults */
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthReady, isLoggedIn, authorId]);
  
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 100,
    damping: 30,
    restDelta: 0.001
  });

  if (!post) {
    return (
      <div className="min-h-screen bg-surface">
        <Navbar />
        <main className="py-32 px-4 text-center">
          <h1 className="text-8xl font-black text-surface-2 font-space mb-4">404</h1>
          <h2 className="text-3xl font-bold mb-8">Article not found</h2>
          <Link href="/" className="inline-flex items-center gap-2 px-8 py-4 bg-foreground text-accent-contrast font-bold rounded-2xl hover:bg-purple-600 transition-all">
            <ArrowLeft size={20} /> Back to Civilization
          </Link>
        </main>
        <Footer />
      </div>
    );
  }

  const wordCount = post.content ? htmlToPlainText(post.content).split(/\s+/).filter(Boolean).length : 0;
  const readingTime = Math.ceil(wordCount / 225);
  const shareUrl = typeof window !== 'undefined' ? window.location.href : '';
  // Author page accepts the central user UUID (GET /authors/:id); the
  // detail payload carries author_id. (author_handle may be a derived
  // display handle, not a stored username, so it is not used as a link.)
  const authorHref = post.author_id ? `/author/${post.author_id}` : null;
  const categoryHref =
    post.category_slug && post.category_slug !== 'uncategorized'
      ? `/c?c=${encodeURIComponent(post.category_slug)}`
      : null;

  const copyLink = () => {
    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const tags: { slug: string; name: string }[] = (Array.isArray(post.tags) ? post.tags : [])
    .filter((t: any) => t && typeof t.slug === 'string' && t.slug)
    .map((t: any) => ({ slug: t.slug, name: typeof t.name === 'string' && t.name ? t.name : t.slug }));

  const isOwnArticle = Boolean(user?.id && authorId && String(user.id) === authorId);

  const handleLike = async () => {
    if (!postId || likeBusy) return;
    if (!isLoggedIn) {
      redirectToLogin();
      return;
    }
    setLikeBusy(true);
    try {
      const res = await togglePostLike(postId);
      if (res.status === 401) {
        redirectToLogin();
        return;
      }
      if (!res.ok) return;
      const data: any = await res.json().catch(() => null);
      if (typeof data?.liked === 'boolean') setLiked(data.liked);
      else setLiked((v) => !v);
      if (typeof data?.like_count === 'number') setLikeCount(data.like_count);
      else setLikeCount((c) => (liked ? Math.max(0, c - 1) : c + 1));
    } catch {
      /* keep current state */
    } finally {
      setLikeBusy(false);
    }
  };

  const handleBookmark = async () => {
    if (!postId || bookmarkBusy) return;
    if (!isLoggedIn) {
      redirectToLogin();
      return;
    }
    setBookmarkBusy(true);
    try {
      const res = await setPostBookmark(postId, !bookmarked);
      if (res.status === 401) {
        redirectToLogin();
        return;
      }
      if (!res.ok) return;
      const data: any = await res.json().catch(() => null);
      if (typeof data?.bookmarked === 'boolean') setBookmarked(data.bookmarked);
      else setBookmarked((v) => !v);
    } catch {
      /* keep current state */
    } finally {
      setBookmarkBusy(false);
    }
  };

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

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = commentBody.trim();
    if (!postId || !body || commentSubmitting) return;
    if (!isLoggedIn) {
      redirectToLogin();
      return;
    }
    setCommentSubmitting(true);
    setCommentError('');
    setCommentNotice('');
    try {
      const res = await createPostComment(postId, body);
      if (res.status === 401) {
        redirectToLogin();
        return;
      }
      const data: any = await res.json().catch(() => null);
      if (!res.ok) {
        setCommentError('टिप्पणी नहीं भेजी जा सकी। कृपया फिर से प्रयास करें।');
        return;
      }
      const created = data?.comment || data;
      setCommentBody('');
      if (created?.status === 'pending') {
        setCommentNotice('समीक्षा में है, प्रकाशित होने पर दिखेगा');
      }
      void loadComments();
    } catch {
      setCommentError('टिप्पणी नहीं भेजी जा सकी। कृपया फिर से प्रयास करें।');
    } finally {
      setCommentSubmitting(false);
    }
  };

  const handleReplySubmit = async (e: React.FormEvent, parentId: string) => {
    e.preventDefault();
    const body = replyBody.trim();
    if (!postId || !body || replySubmitting) return;
    if (!isLoggedIn) {
      redirectToLogin();
      return;
    }
    setReplySubmitting(true);
    setReplyError('');
    try {
      const res = await createPostComment(postId, body, parentId);
      if (res.status === 401) {
        redirectToLogin();
        return;
      }
      const data: any = await res.json().catch(() => null);
      if (!res.ok) {
        setReplyError('जवाब नहीं भेजा जा सका। कृपया फिर से प्रयास करें।');
        return;
      }
      const created = data?.comment || data;
      setReplyBody('');
      setReplyToId(null);
      if (created?.status === 'pending') {
        setCommentNotice('समीक्षा में है, प्रकाशित होने पर दिखेगा');
      }
      void loadComments();
    } catch {
      setReplyError('जवाब नहीं भेजा जा सका। कृपया फिर से प्रयास करें।');
    } finally {
      setReplySubmitting(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!commentId) return;
    if (typeof window !== 'undefined' && !window.confirm('क्या आप यह टिप्पणी हटाना चाहते हैं?')) return;
    try {
      const res = await deletePostComment(commentId);
      if (res.status === 401) {
        redirectToLogin();
        return;
      }
      if (!res.ok) return;
      setComments((prev) => prev.filter((c) => String(c.id) !== String(commentId)));
    } catch {
      /* keep current list */
    }
  };

  const canDeleteComment = (c: VartalekhPostComment) => {
    if (!user?.id) return false;
    const uid = String(user.id);
    if (c.author_id != null && String(c.author_id) === uid) return true;
    if (authorId && uid === authorId) return true;
    return Boolean(user.isSuperAdmin || user.is_superadmin);
  };

  // Thread one level: replies render under their parent; a reply whose
  // parent is missing (or itself a reply) is treated as top-level.
  const byCreatedAt = (a: VartalekhPostComment, b: VartalekhPostComment) => {
    const ta = a.created_at ? new Date(a.created_at).getTime() : 0;
    const tb = b.created_at ? new Date(b.created_at).getTime() : 0;
    return ta - tb;
  };
  const parentIds = new Set(
    comments.filter((c) => !c.parent_id).map((c) => String(c.id))
  );
  const topLevelComments = comments
    .filter((c) => !c.parent_id || !parentIds.has(String(c.parent_id)))
    .sort(byCreatedAt);
  const repliesByParent = new Map<string, VartalekhPostComment[]>();
  for (const c of comments) {
    if (c.parent_id && parentIds.has(String(c.parent_id))) {
      const list = repliesByParent.get(String(c.parent_id)) || [];
      list.push(c);
      repliesByParent.set(String(c.parent_id), list);
    }
  }
  repliesByParent.forEach((list) => list.sort(byCreatedAt));

  const renderComment = (c: VartalekhPostComment, isReply: boolean) => {
    const displayName = c.author_name || (c.author_handle ? `@${c.author_handle}` : 'पाठक');
    const date = formatCommentDate(c.created_at);
    const topId = c.parent_id && parentIds.has(String(c.parent_id)) ? String(c.parent_id) : String(c.id);
    const replyOpen = replyToId === topId && !isReply;
    return (
      <div key={c.id} className={isReply ? '' : 'bg-background rounded-3xl border border-surface-2 p-5'}>
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 shrink-0 rounded-full bg-purple-100 flex items-center justify-center font-bold text-sm text-purple-600 border border-purple-200">
              {displayName.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-foreground truncate">{displayName}</p>
              {date && <p className="text-xs font-medium text-muted">{date}</p>}
            </div>
          </div>
          {canDeleteComment(c) && (
            <button
              type="button"
              onClick={() => void handleDeleteComment(String(c.id))}
              className="shrink-0 inline-flex items-center gap-1 text-xs font-bold text-muted hover:text-red-600 transition-colors"
              title="टिप्पणी हटाएँ"
            >
              <Trash2 size={14} />
              हटाएँ
            </button>
          )}
        </div>
        <p className="text-sm leading-relaxed text-text-soft mt-3 whitespace-pre-wrap break-words">{c.body}</p>
        {!isReply && isLoggedIn && (
          <div className="mt-3">
            <button
              type="button"
              onClick={() => {
                setReplyToId(replyOpen ? null : topId);
                setReplyBody('');
                setReplyError('');
              }}
              className="text-xs font-bold text-purple-600 hover:text-purple-800 transition-colors"
            >
              जवाब दें
            </button>
            {replyOpen && (
              <form onSubmit={(e) => void handleReplySubmit(e, topId)} className="mt-3">
                <textarea
                  value={replyBody}
                  onChange={(e) => setReplyBody(e.target.value)}
                  rows={3}
                  placeholder="अपना जवाब लिखें…"
                  className="w-full rounded-2xl border border-line bg-surface px-4 py-3 text-sm leading-relaxed text-foreground placeholder:text-muted focus:border-purple-600 focus:outline-none focus:ring-2 focus:ring-purple-100"
                />
                {replyError && <p className="text-sm font-medium text-red-600 mt-2">{replyError}</p>}
                <div className="flex items-center gap-3 mt-3">
                  <button
                    type="submit"
                    disabled={replySubmitting || !replyBody.trim()}
                    className="px-5 py-2.5 bg-foreground text-accent-contrast rounded-xl text-sm font-bold hover:bg-purple-600 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {replySubmitting ? 'भेजा जा रहा है…' : 'जवाब भेजें'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setReplyToId(null);
                      setReplyBody('');
                      setReplyError('');
                    }}
                    className="text-sm font-bold text-muted hover:text-foreground transition-colors"
                  >
                    रद्द करें
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-surface font-sans selection:bg-purple-100">
      <Navbar />
      
      {/* Scroll Progress Bar */}
      <motion.div 
        className="fixed top-0 left-0 right-0 h-1 bg-purple-600 origin-left z-[60]"
        style={{ scaleX }}
      />

      <main className="relative">
        {/* Article Hero */}
        <header className="relative py-16 md:py-24 bg-background/50">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            <nav className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-muted mb-8">
              <Link href="/" className="hover:text-purple-600 transition-colors">Home</Link>
              <ChevronRight size={14} />
              {categoryHref ? (
                <Link href={categoryHref} className="text-purple-600 hover:text-purple-800 transition-colors">{post.category_name}</Link>
              ) : (
                <span className="text-purple-600">{post.category_name}</span>
              )}
            </nav>

            <motion.h1 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-4xl md:text-6xl font-bold tracking-tight leading-[1.1] font-space text-foreground mb-8"
            >
              {post.title}
            </motion.h1>

            <div className="flex flex-wrap items-center gap-6 py-6 border-y border-line/60">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-purple-100 flex items-center justify-center font-bold text-lg text-purple-600 border border-purple-200 shadow-sm">
                  {post.author_name?.charAt(0)}
                </div>
                <div>
                  {authorHref ? (
                    <Link href={authorHref} className="text-sm font-bold text-foreground hover:text-purple-600 transition-colors">{post.author_name}</Link>
                  ) : (
                    <p className="text-sm font-bold text-foreground">{post.author_name}</p>
                  )}
                  {post.author_handle && (
                    <p className="text-xs font-medium text-muted">@{post.author_handle}</p>
                  )}
                </div>
              </div>

              <div className="h-8 w-px bg-line hidden sm:block"></div>

              <div className="flex items-center gap-6 text-sm font-semibold text-muted">
                <span className="flex items-center gap-2">
                  <Calendar size={16} className="text-muted" />
                  {post.published_at ? new Date(post.published_at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : 'Recently Published'}
                </span>
                <span className="flex items-center gap-2">
                  <Clock size={16} className="text-muted" />
                  {readingTime} min read
                </span>
              </div>
            </div>

            {/* Engagement row: views / like / bookmark / share */}
            <div className="flex flex-wrap items-center gap-3 mt-6">
              <span
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-line bg-surface text-sm font-bold text-text-soft"
                title="कुल देखा गया"
              >
                <Eye size={16} className="text-muted" />
                {formatHindiCount(viewCount)}
                <span className="text-xs font-semibold text-muted">देखा</span>
              </span>
              <button
                type="button"
                onClick={() => void handleLike()}
                disabled={likeBusy}
                aria-pressed={liked}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-full border text-sm font-bold transition-all disabled:opacity-60 disabled:cursor-not-allowed ${liked ? 'bg-purple-600 border-purple-600 text-accent-contrast' : 'bg-surface border-line text-text-soft hover:border-purple-600 hover:text-purple-600'}`}
                title="पसंद करें"
              >
                <Heart size={16} fill={liked ? 'currentColor' : 'none'} />
                {formatHindiCount(likeCount)}
                <span className="text-xs font-semibold opacity-70">पसंद</span>
              </button>
              <button
                type="button"
                onClick={() => void handleBookmark()}
                disabled={bookmarkBusy}
                aria-pressed={bookmarked}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-full border text-sm font-bold transition-all disabled:opacity-60 disabled:cursor-not-allowed ${bookmarked ? 'bg-purple-600 border-purple-600 text-accent-contrast' : 'bg-surface border-line text-text-soft hover:border-purple-600 hover:text-purple-600'}`}
                title="बुकमार्क करें"
              >
                <Bookmark size={16} fill={bookmarked ? 'currentColor' : 'none'} />
                <span className="text-xs font-semibold">{bookmarked ? 'सहेजा गया' : 'सहेजें'}</span>
              </button>
              <button
                type="button"
                onClick={copyLink}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-full border text-sm font-bold transition-all ${copied ? 'bg-purple-600 border-purple-600 text-accent-contrast' : 'bg-surface border-line text-text-soft hover:border-purple-600 hover:text-purple-600'}`}
                title="लिंक कॉपी करें"
              >
                <LinkIcon size={16} />
                <span className="text-xs font-semibold">{copied ? 'कॉपी हुआ' : 'शेयर करें'}</span>
              </button>
            </div>
          </div>
        </header>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-12 py-12">
            
            {/* Sidebar Share (Sticky Desktop) */}
            <aside className="hidden lg:block">
              <div className="sticky top-32 flex flex-col gap-4">
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-muted mb-2">Share</p>
                <button 
                  onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(post.title + ' ' + shareUrl)}`)}
                  className="w-12 h-12 rounded-2xl bg-surface border border-surface-2 flex items-center justify-center text-muted hover:bg-green-50 hover:text-green-600 hover:border-green-100 transition-all shadow-sm"
                  title="Share on WhatsApp"
                >
                  <MessageCircle size={20} />
                </button>
                <button 
                  onClick={() => window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(post.title)}&url=${encodeURIComponent(shareUrl)}`)}
                  className="w-12 h-12 rounded-2xl bg-surface border border-surface-2 flex items-center justify-center text-muted hover:bg-blue-50 hover:text-blue-400 hover:border-blue-100 transition-all shadow-sm"
                  title="Share on X"
                >
                  <Twitter size={18} />
                </button>
                <button 
                  onClick={copyLink}
                  className={`w-12 h-12 rounded-2xl border flex items-center justify-center transition-all shadow-sm ${copied ? 'bg-purple-600 border-purple-600 text-accent-contrast' : 'bg-surface border-surface-2 text-muted hover:bg-purple-50 hover:text-purple-600 hover:border-purple-100'}`}
                  title="Copy Link"
                >
                  <LinkIcon size={18} />
                </button>
              </div>
            </aside>

            {/* Main Content */}
            <article className="max-w-3xl mx-auto lg:mx-0 order-first lg:order-none">
              {post.cover_image_url && (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.2 }}
                  className="relative w-full aspect-[16/9] mb-12 rounded-[2.5rem] overflow-hidden shadow-2xl shadow-purple-900/10 border border-surface-2"
                >
                  <Image
                    src={post.cover_image_url}
                    alt={post.title}
                    fill
                    priority
                    className="object-cover"
                  />
                </motion.div>
              )}

              <div 
                className="prose prose-xl prose-purple max-w-none text-foreground font-sans leading-relaxed selection:bg-purple-100
                  prose-headings:font-space prose-headings:font-bold prose-headings:tracking-tight
                  prose-p:mb-8 prose-p:leading-[1.8]
                  prose-blockquote:border-l-4 prose-blockquote:border-purple-600 prose-blockquote:bg-purple-50 prose-blockquote:py-2 prose-blockquote:px-8 prose-blockquote:rounded-r-2xl prose-blockquote:italic
                  prose-img:rounded-3xl prose-img:shadow-lg
                  prose-a:text-purple-600 prose-a:font-bold !font-hindi"
                dangerouslySetInnerHTML={{ __html: sanitizeHtml(post.content) }}
              />

              {tags.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-12">
                  {tags.map((tag) => (
                    <Link
                      key={tag.slug}
                      href={`/blog?tag=${encodeURIComponent(tag.slug)}`}
                      className="inline-flex items-center px-4 py-1.5 rounded-full bg-purple-50 border border-purple-100 text-xs font-bold text-purple-700 hover:bg-purple-600 hover:text-accent-contrast hover:border-purple-600 transition-all"
                    >
                      #{tag.name}
                    </Link>
                  ))}
                </div>
              )}

              {/* Author Footer Card */}
              <footer className="mt-20 pt-12 border-t border-surface-2">
                <div className="bg-background rounded-[2.5rem] p-8 md:p-12 flex flex-col md:flex-row items-center gap-8 border border-surface-2">
                  <div className="w-24 h-24 rounded-full bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center text-4xl font-black text-accent-contrast shadow-xl shadow-purple-200">
                    {post.author_name?.charAt(0)}
                  </div>
                  <div className="text-center md:text-left flex-1">
                    <h4 className="text-2xl font-bold font-space text-foreground mb-2">Written by {post.author_name}</h4>
                    {(authorHref || (authorId && !isOwnArticle)) && (
                      <div className="flex flex-wrap items-center justify-center md:justify-start gap-4">
                        {authorHref && (
                          <Link
                            href={authorHref}
                            className="px-6 py-2 bg-surface border border-line rounded-full text-xs font-black uppercase tracking-widest text-text-soft hover:border-purple-600 hover:text-purple-600 transition-all"
                          >
                            लेखक के सभी लेख
                          </Link>
                        )}
                        {authorId && !isOwnArticle && (
                          <button
                            type="button"
                            onClick={() => void handleFollow()}
                            disabled={followBusy}
                            aria-pressed={following}
                            className={`px-6 py-2 rounded-full text-xs font-black uppercase tracking-widest transition-all disabled:opacity-60 disabled:cursor-not-allowed ${following ? 'bg-purple-600 text-accent-contrast hover:bg-purple-700' : 'bg-foreground text-accent-contrast hover:bg-purple-600'}`}
                          >
                            {following ? 'फ़ॉलो कर रहे हैं' : 'फ़ॉलो करें'}
                          </button>
                        )}
                        {followerCount > 0 && (
                          <span className="text-xs font-bold text-muted">
                            {formatHindiCount(followerCount)} फ़ॉलोअर्स
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </footer>

              {/* Comments */}
              <section className="mt-16" id="comments">
                <h3 className="text-2xl font-bold font-space text-foreground mb-6">
                  टिप्पणियाँ
                  {commentsLoaded && comments.length > 0 && (
                    <span className="text-base font-semibold text-muted ml-2">({formatHindiCount(comments.length)})</span>
                  )}
                </h3>

                {isLoggedIn ? (
                  <form onSubmit={(e) => void handleCommentSubmit(e)} className="bg-background rounded-3xl border border-surface-2 p-5 mb-8">
                    <textarea
                      value={commentBody}
                      onChange={(e) => {
                        setCommentBody(e.target.value);
                        if (commentNotice) setCommentNotice('');
                        if (commentError) setCommentError('');
                      }}
                      rows={4}
                      placeholder="अपनी टिप्पणी लिखें…"
                      className="w-full rounded-2xl border border-line bg-surface px-4 py-3 text-sm leading-relaxed text-foreground placeholder:text-muted focus:border-purple-600 focus:outline-none focus:ring-2 focus:ring-purple-100"
                    />
                    {commentNotice && (
                      <p className="text-sm font-medium text-purple-700 mt-3" role="status">{commentNotice}</p>
                    )}
                    {commentError && (
                      <p className="text-sm font-medium text-red-600 mt-3" role="alert">{commentError}</p>
                    )}
                    <button
                      type="submit"
                      disabled={commentSubmitting || !commentBody.trim()}
                      className="mt-4 px-6 py-3 bg-foreground text-accent-contrast rounded-xl text-sm font-bold hover:bg-purple-600 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {commentSubmitting ? 'भेजा जा रहा है…' : 'टिप्पणी भेजें'}
                    </button>
                  </form>
                ) : (
                  <div className="bg-background rounded-3xl border border-surface-2 p-6 mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <p className="text-sm font-medium text-text-soft">टिप्पणी करने के लिए लॉगिन करें।</p>
                    <Link
                      href={buildLoginUrl(typeof window !== 'undefined' ? `${window.location.pathname}${window.location.search}` : '/')}
                      className="inline-flex items-center justify-center px-6 py-3 bg-foreground text-accent-contrast rounded-xl text-sm font-bold hover:bg-purple-600 transition-all"
                    >
                      लॉगिन करें
                    </Link>
                  </div>
                )}

                {!commentsLoaded ? (
                  <p className="text-sm font-medium text-muted py-6">टिप्पणियाँ लोड हो रही हैं…</p>
                ) : commentsError ? (
                  <div className="py-6">
                    <p className="text-sm font-medium text-muted mb-3">टिप्पणियाँ लोड नहीं हो सकीं।</p>
                    <button
                      type="button"
                      onClick={() => void loadComments()}
                      className="px-5 py-2.5 bg-surface border border-line rounded-xl text-sm font-bold text-text-soft hover:border-purple-600 hover:text-purple-600 transition-all"
                    >
                      फिर से प्रयास करें
                    </button>
                  </div>
                ) : comments.length === 0 ? (
                  <p className="text-sm font-medium text-muted py-6">अभी कोई टिप्पणी नहीं है। पहली टिप्पणी करें।</p>
                ) : (
                  <div className="space-y-4">
                    {topLevelComments.map((c) => (
                      <div key={c.id} className="space-y-3">
                        {renderComment(c, false)}
                        {(repliesByParent.get(String(c.id)) || []).length > 0 && (
                          <div className="ml-6 sm:ml-10 space-y-3 border-l-2 border-purple-100 pl-4">
                            {(repliesByParent.get(String(c.id)) || []).map((r) => renderComment(r, true))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {relatedPosts.length > 0 && (
                <section className="mt-16">
                  <h3 className="text-2xl font-bold font-space text-foreground mb-6">संबंधित लेख</h3>
                  <div className="space-y-6">
                    {relatedPosts.map((related: any) => (
                      <Link
                        key={related.id}
                        href={articleHref(related)}
                        className="flex gap-5 items-start bg-background rounded-3xl border border-surface-2 p-5 hover:shadow-md hover:border-purple-200 transition-all group"
                      >
                        {related.cover_image_url && (
                          <div className="relative w-28 h-20 shrink-0 rounded-2xl overflow-hidden bg-surface-2">
                            <Image src={related.cover_image_url} alt={related.title} fill sizes="112px" className="object-cover" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-[11px] font-bold uppercase tracking-widest text-purple-600 mb-1">{related.category_name}</p>
                          <h4 className="text-lg font-bold font-space leading-snug text-foreground group-hover:text-purple-600 transition-colors">{related.title}</h4>
                          {postExcerpt(related) && (
                            <p className="text-sm text-muted mt-1 line-clamp-2">{postExcerpt(related)}</p>
                          )}
                        </div>
                      </Link>
                    ))}
                  </div>
                </section>
              )}
            </article>

          </div>
        </div>
      </main>

      {/* Mobile Share Bar */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 bg-surface/80 backdrop-blur-xl border-t border-surface-2 py-4 px-6 z-50 flex justify-between items-center shadow-[0_-10px_40px_rgba(0,0,0,0.05)]">
        <div className="flex items-center gap-2">
          <Share2 size={16} className="text-purple-600" />
          <span className="text-[10px] font-black uppercase tracking-widest text-muted">Share Story</span>
        </div>
        <div className="flex gap-4">
          <button 
            onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(post.title + ' ' + shareUrl)}`)}
            className="w-10 h-10 rounded-xl bg-green-50 text-green-600 flex items-center justify-center"
          >
            <MessageCircle size={18} />
          </button>
          <button 
            onClick={() => window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(post.title)}&url=${encodeURIComponent(shareUrl)}`)}
            className="w-10 h-10 rounded-xl bg-blue-50 text-blue-400 flex items-center justify-center"
          >
            <Twitter size={16} />
          </button>
          <button 
            onClick={copyLink}
            className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${copied ? 'bg-purple-600 text-accent-contrast' : 'bg-purple-50 text-purple-600'}`}
          >
            <LinkIcon size={16} />
          </button>
        </div>
      </div>

      <Footer />
    </div>
  );
}
