"use client";

import Link from 'next/link';
import Image from 'next/image';
import { ArrowUpRight, ArrowLeft, Circle } from 'lucide-react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { articleHref, postExcerpt } from '@/lib/utils';
import PublisherCta from '@/components/PublisherCta';

interface CategoryClientProps {
  category: {
    id: string;
    name: string;
    slug: string;
  };
  posts: any[];
  total: number;
  page: number;
  totalPages: number;
}

export default function CategoryClient({ category, posts, total, page, totalPages }: CategoryClientProps) {
  return (
    <div className="min-h-screen bg-surface text-foreground font-sans selection:bg-purple-200">
      <Navbar />
      
      <main className="pt-24 pb-20">
        {/* Category Header */}
        <section className="relative py-16 mb-12 overflow-hidden">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-full max-w-7xl">
            <div className="absolute top-0 left-1/4 w-64 h-64 bg-purple-100/40 rounded-full blur-[100px]"></div>
            <div className="absolute bottom-0 right-1/4 w-72 h-72 bg-blue-100/40 rounded-full blur-[110px]"></div>
          </div>

          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative text-center">
            <Link 
              href="/" 
              className="inline-flex items-center gap-2 text-xs font-bold text-muted hover:text-purple-600 mb-6 transition-colors group"
            >
              <ArrowLeft size={14} className="transition-transform group-hover:-translate-x-1" />
              Back to Home
            </Link>
            
            <h1 className="text-5xl md:text-7xl font-bold tracking-tight font-space mb-4 uppercase">
              {category.name}
            </h1>
            <div className="w-20 h-1.5 bg-gradient-to-r from-purple-600 to-blue-600 mx-auto rounded-full mb-6"></div>
            <p className="text-muted font-medium text-lg max-w-xl mx-auto">
              Exploring the latest stories and insights in <span className="text-foreground font-bold">{category.name}</span>.
            </p>
          </div>
        </section>

        {/* Content Grid */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-10">
            {posts.map((post, i) => {
              const safeSlug = articleHref(post);
              const displayDate = post.published_at;

              return (
                <article key={post.id} className="group relative flex flex-col bg-surface rounded-[2.5rem] border border-surface-2 overflow-hidden hover:shadow-[0_20px_50px_rgba(100,100,255,0.08)] transition-all duration-500 hover:-translate-y-2">
                  <Link href={safeSlug} className="block relative h-64 w-full overflow-hidden">
                    {post.cover_image_url ? (
                      <Image src={post.cover_image_url} alt={post.title} fill sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw" className="object-cover transition-transform duration-700 group-hover:scale-110" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-background text-purple-100">
                        <span className="font-space font-bold text-8xl opacity-10">{i + 1}</span>
                      </div>
                    )}
                  </Link>
                  
                  <div className="flex-1 flex flex-col p-8">
                    <div className="flex items-center gap-3 mb-4 text-[11px] font-bold text-muted uppercase tracking-widest">
                      <Circle size={8} className="text-purple-600 animate-pulse" />
                      {displayDate ? new Date(displayDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Recently Published'}
                    </div>
                    
                    <h3 className="text-2xl font-bold mb-4 font-space leading-tight group-hover:text-purple-600 transition-colors">
                      <Link href={safeSlug}>
                        {post.title}
                      </Link>
                    </h3>
                  
                    <p className="text-muted line-clamp-2 mb-8 text-sm font-medium leading-relaxed">
                      {postExcerpt(post)}
                    </p>
                    
                    <div className="mt-auto flex items-center justify-between pt-6 border-t border-background">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full bg-purple-50 flex items-center justify-center font-bold text-[10px] text-purple-600 border border-purple-100">
                          {post.author_name?.charAt(0)}
                        </div>
                        <span className="text-xs font-bold text-text-soft">{post.author_name}</span>
                      </div>
                      <Link href={safeSlug} className="w-10 h-10 rounded-full border border-surface-2 flex items-center justify-center text-muted group-hover:bg-purple-600 group-hover:text-accent-contrast group-hover:border-purple-600 transition-all">
                        <ArrowUpRight size={18} />
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
            
            {posts.length === 0 && (
              <div className="col-span-full py-20 px-6 text-center bg-background/50 rounded-[3rem] border border-dashed border-line">
                <p className="text-xl font-bold text-text-soft font-space tracking-tight mb-3">इस category में अभी कोई लेख नहीं है</p>
                <p className="text-sm text-muted font-medium max-w-md mx-auto mb-8">इस विषय पर पहला लेख आप लिख सकते हैं — publisher बनकर जुड़ें।</p>
                <PublisherCta size="sm" />
              </div>
            )}
          </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="mt-16 flex flex-col sm:flex-row items-center justify-between gap-4">
            <p className="text-sm text-muted font-medium">
              Showing {Math.min((page - 1) * 12 + 1, total)} - {Math.min(page * 12, total)} of {total} posts
            </p>
            <div className="flex items-center gap-3">
              {page > 1 ? (
                <Link
                  href={"/c?c=" + category.slug + (page > 2 ? "&page=" + (page - 1) : "")}
                  className="px-5 py-2.5 rounded-xl border border-line text-sm font-bold text-text-soft hover:bg-background hover:border-purple-200 hover:text-purple-600 transition-all"
                >
                  Previous
                </Link>
              ) : (
                <span className="px-5 py-2.5 rounded-xl border border-surface-2 text-sm font-bold text-line-strong cursor-not-allowed">
                  Previous
                </span>
              )}
              
              <span className="text-sm font-bold text-text-soft min-w-[80px] text-center">
                Page {page} of {totalPages}
              </span>
              
              {page < totalPages ? (
                <Link
                  href={"/c?c=" + category.slug + "&page=" + (page + 1)}
                  className="px-5 py-2.5 rounded-xl bg-purple-600 text-sm font-bold text-accent-contrast hover:bg-purple-700 transition-all shadow-[0_8px_16px_rgba(124,58,237,0.2)]"
                >
                  Next
                </Link>
              ) : (
                <span className="px-5 py-2.5 rounded-xl bg-surface-2 text-sm font-bold text-line-strong cursor-not-allowed">
                  Next
                </span>
              )}
            </div>
          </div>
        )}

        </section>
      </main>
      
      <Footer />
    </div>
  );
}
