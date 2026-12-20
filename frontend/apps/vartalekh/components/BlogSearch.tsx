"use client";

// Blog archive search island: the search box submits to /blog?q=... and
// the server page calls GET /posts?search=... (backend title+content text
// search), so results are not limited to whatever happened to be loaded
// client-side. The initial list is SSR'd; this component renders it and
// owns the input.
import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { PenLine } from 'lucide-react';
import PublisherCta from './PublisherCta';
import { articleHref, postExcerpt } from '@/lib/utils';

export default function BlogSearch({ posts, initialQuery = '' }: { posts: any[]; initialQuery?: string }) {
  const [query, setQuery] = useState(initialQuery);
  const router = useRouter();

  const hasQuery = initialQuery.trim().length > 0;

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    router.push(q ? `/blog?q=${encodeURIComponent(q)}` : '/blog');
  };

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-4xl font-bold font-space">Blog Archive</h1>
          <p className="text-muted mt-1">
            {hasQuery ? `“${initialQuery.trim()}” के लिए परिणाम` : 'All published posts in one place.'}
          </p>
        </div>
        <form onSubmit={submitSearch} className="flex w-full sm:w-auto gap-2">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            name="q"
            placeholder="लेख खोजें…"
            aria-label="लेख खोजें"
            className="w-full sm:w-72 border border-line rounded-xl px-4 py-2"
          />
          <button
            type="submit"
            className="px-4 py-2 bg-foreground text-accent-contrast rounded-xl text-sm font-bold hover:bg-purple-600 transition-all shrink-0"
          >
            खोजें
          </button>
        </form>
      </div>

      {hasQuery && posts.length === 0 ? (
        <div className="py-20 px-6 text-center bg-background/50 rounded-[3rem] border border-dashed border-line">
          <p className="text-xl font-bold text-text-soft font-space tracking-tight mb-2">इस खोज के लिए कोई लेख नहीं मिला</p>
          <p className="text-sm text-muted font-medium mb-6">दूसरा शब्द खोजकर देखें या खोज साफ़ करके सभी लेख देखें।</p>
          <Link
            href="/blog"
            className="inline-block px-6 py-2.5 bg-foreground text-accent-contrast rounded-xl text-sm font-bold hover:bg-purple-600 transition-all"
          >
            खोज साफ़ करें
          </Link>
        </div>
      ) : !hasQuery && posts.length === 0 ? (
        <div className="py-20 px-6 text-center bg-background/50 rounded-[3rem] border border-dashed border-line">
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-purple-100 text-purple-600">
            <PenLine size={28} />
          </div>
          <h2 className="text-2xl md:text-3xl font-bold font-space tracking-tight text-foreground mb-4">अभी कोई लेख प्रकाशित नहीं हुआ है</h2>
          <p className="text-muted font-medium leading-relaxed max-w-xl mx-auto mb-8">
            VartaLekh पर पहला लेख आपका हो सकता है। कोई भी व्यक्ति publisher बनकर यहाँ लिख सकता है — मुफ़्त खाता बनाएँ, अपना @username तय करें, और लिखना शुरू करें। लेख समीक्षा के बाद प्रकाशित होता है।
          </p>
          <PublisherCta size="lg" />
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {posts.map((post) => (
            <article key={post.id} className="border border-surface-2 rounded-2xl overflow-hidden hover:shadow-lg transition-shadow">
              {post.cover_image_url && (
                <div className="relative h-52 w-full">
                  <Image src={post.cover_image_url} alt={post.title} fill sizes="(max-width: 768px) 100vw, 50vw" className="object-cover" />
                </div>
              )}
              <div className="p-6">
                <p className="text-xs uppercase tracking-wider text-purple-600 font-bold">{post.category_name}</p>
                <h2 className="text-2xl font-bold mt-2 mb-2">{post.title}</h2>
                {postExcerpt(post) && (
                  <p className="text-sm text-muted mb-3 line-clamp-2">{postExcerpt(post)}</p>
                )}
                <p className="text-sm text-muted mb-4">By {post.author_name}</p>
                <Link href={articleHref(post)} className="text-sm font-bold text-purple-600">Read full post →</Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
