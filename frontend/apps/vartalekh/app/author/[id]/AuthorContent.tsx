"use client";
import { vartalekhFetch } from '@/lib/api-client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useParams } from 'next/navigation';
import Footer from '@/components/Footer';
import { sanitizeHtml } from '@/lib/sanitizeHtml';
import { articleHref } from '@/lib/utils';

export default function AuthorContent() {
  const params = useParams();
  const id = params.id as string;
  const [author, setAuthor] = useState<any>(null);
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    vartalekhFetch(`/authors/${id}`)
      .then(res => {
        if (!res.ok) throw new Error('Not found');
        return res.text();
      })
      .then(text => {
        try {
          const data = JSON.parse(text);
          setAuthor(data.author);
          setPosts(data.posts);
          setLoading(false);
        } catch (e) {
          setLoading(false);
        }
      })
      .catch(() => {
        setLoading(false);
      });
  }, [id]);

  if (loading) return <div className="min-h-screen flex items-center justify-center">Loading...</div>;
  if (!author) return <div className="min-h-screen flex items-center justify-center">Author not found.</div>;

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 font-sans selection:bg-purple-200">
      <header className="border-b border-gray-200 sticky top-0 bg-white/80 backdrop-blur-md z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex justify-between items-center">
          <Link href="/">
            <h1 className="text-2xl font-bold tracking-tight font-space">
              Varta<span className="text-purple-600">Lekh</span>
            </h1>
          </Link>
          <nav className="hidden md:flex gap-6 font-medium text-sm text-gray-600">
            <Link href="/" className="hover:text-purple-600 transition-colors">Home</Link>
            <Link href="/dashboard" className="hover:text-purple-600 transition-colors">Dashboard</Link>
          </nav>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="bg-white p-12 border border-gray-100 shadow-sm rounded-3xl mb-16 text-center">
          <div className="w-32 h-32 bg-purple-50 text-purple-700 rounded-full flex items-center justify-center text-6xl font-bold mx-auto mb-6">
            {author.name.charAt(0).toUpperCase()}
          </div>
          <h1 className="text-4xl md:text-5xl font-bold text-gray-900 font-space tracking-tight">{author.name}</h1>
          <p className="text-gray-500 mt-4 font-semibold">Author Profile</p>
        </div>

        <section>
          <div className="flex justify-between items-end mb-8 border-b border-gray-200 pb-4">
            <h2 className="text-2xl font-bold tracking-tight font-space">Published Articles</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {posts.map((post: any, i: number) => (
              <article key={post.id} className="group flex flex-col bg-white rounded-2xl shadow-sm hover:shadow-md transition-shadow border border-gray-100 overflow-hidden">
                <Link href={articleHref(post)} className="block relative h-56 w-full overflow-hidden bg-gray-100">
                  {post.cover_image_url ? (
                    <Image src={post.cover_image_url} alt={post.title} fill className="object-cover transition-transform duration-500 group-hover:scale-105" />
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
                    className="text-gray-600 line-clamp-3 mb-4 text-sm"
                    dangerouslySetInnerHTML={{ __html: sanitizeHtml(post.excerpt ?? post.content ?? '') }}
                  />
                </div>
              </article>
            ))}
            {posts.length === 0 && (
              <div className="col-span-full py-20 text-center bg-white rounded-2xl border border-gray-100 shadow-sm">
                <p className="text-lg font-medium text-gray-500 font-space">इस लेखक के अभी कोई लेख प्रकाशित नहीं हुए हैं।</p>
              </div>
            )}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
