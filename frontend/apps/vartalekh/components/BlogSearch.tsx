"use client";

// Blog archive search island: filters the server-fetched posts client-side
// (title/category/author), so typing filters instantly without a round
// trip. The initial list is SSR'd; this component only owns the input.
import { useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { PenLine } from 'lucide-react';
import PublisherCta from './PublisherCta';
import { articleHref } from '@/lib/utils';

export default function BlogSearch({ posts }: { posts: any[] }) {
  const [query, setQuery] = useState('');

  const filteredPosts = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return posts;
    return posts.filter((p) =>
      `${p.title} ${p.category_name} ${p.author_name}`.toLowerCase().includes(q)
    );
  }, [posts, query]);

  const hasQuery = query.trim().length > 0;

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-4xl font-bold font-space">Blog Archive</h1>
          <p className="text-gray-500 mt-1">All published posts in one place.</p>
        </div>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="लेख खोजें…"
          className="w-full sm:w-72 border border-gray-200 rounded-xl px-4 py-2"
        />
      </div>

      {!hasQuery && posts.length === 0 ? (
        <div className="py-20 px-6 text-center bg-gray-50/50 rounded-[3rem] border border-dashed border-gray-200">
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-purple-100 text-purple-600">
            <PenLine size={28} />
          </div>
          <h2 className="text-2xl md:text-3xl font-bold font-space tracking-tight text-gray-900 mb-4">अभी कोई लेख प्रकाशित नहीं हुआ है</h2>
          <p className="text-gray-500 font-medium leading-relaxed max-w-xl mx-auto mb-8">
            VartaLekh पर पहला लेख आपका हो सकता है। कोई भी व्यक्ति publisher बनकर यहाँ लिख सकता है — मुफ़्त खाता बनाएँ, अपना @username तय करें, और लिखना शुरू करें। लेख समीक्षा के बाद प्रकाशित होता है।
          </p>
          <PublisherCta size="lg" />
        </div>
      ) : hasQuery && filteredPosts.length === 0 ? (
        <div className="py-20 px-6 text-center bg-gray-50/50 rounded-[3rem] border border-dashed border-gray-200">
          <p className="text-xl font-bold text-gray-700 font-space tracking-tight mb-2">इस खोज के लिए कोई लेख नहीं मिला</p>
          <p className="text-sm text-gray-500 font-medium mb-6">दूसरा शब्द खोजकर देखें या खोज साफ़ करके सभी लेख देखें।</p>
          <button
            type="button"
            onClick={() => setQuery('')}
            className="inline-block px-6 py-2.5 bg-gray-900 text-white rounded-xl text-sm font-bold hover:bg-purple-600 transition-all"
          >
            खोज साफ़ करें
          </button>
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {filteredPosts.map((post) => (
            <article key={post.id} className="border border-gray-100 rounded-2xl overflow-hidden hover:shadow-lg transition-shadow">
              {post.cover_image_url && (
                <div className="relative h-52 w-full">
                  <Image src={post.cover_image_url} alt={post.title} fill sizes="(max-width: 768px) 100vw, 50vw" className="object-cover" />
                </div>
              )}
              <div className="p-6">
                <p className="text-xs uppercase tracking-wider text-purple-600 font-bold">{post.category_name}</p>
                <h2 className="text-2xl font-bold mt-2 mb-2">{post.title}</h2>
                <p className="text-sm text-gray-500 mb-4">By {post.author_name}</p>
                <Link href={articleHref(post)} className="text-sm font-bold text-purple-600">Read full post →</Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
