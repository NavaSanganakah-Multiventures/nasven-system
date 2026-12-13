"use client";

import { useState, useEffect } from 'react';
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
  ChevronRight
} from 'lucide-react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { sanitizeHtml } from '@/lib/sanitizeHtml';
import { articleHref, postExcerpt } from '@/lib/utils';

export default function ArticleClient({ initialPost, relatedPosts = [] }: { initialPost: any; relatedPosts?: any[] }) {
  const post = initialPost;
  const [copied, setCopied] = useState(false);
  
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 100,
    damping: 30,
    restDelta: 0.001
  });

  if (!post) {
    return (
      <div className="min-h-screen bg-white">
        <Navbar />
        <main className="py-32 px-4 text-center">
          <h1 className="text-8xl font-black text-gray-100 font-space mb-4">404</h1>
          <h2 className="text-3xl font-bold mb-8">Article not found</h2>
          <Link href="/" className="inline-flex items-center gap-2 px-8 py-4 bg-gray-900 text-white font-bold rounded-2xl hover:bg-purple-600 transition-all">
            <ArrowLeft size={20} /> Back to Civilization
          </Link>
        </main>
        <Footer />
      </div>
    );
  }

  const wordCount = post.content ? post.content.replace(/<[^>]*>/g, '').split(/\s+/).length : 0;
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

  return (
    <div className="min-h-screen bg-white font-sans selection:bg-purple-100">
      <Navbar />
      
      {/* Scroll Progress Bar */}
      <motion.div 
        className="fixed top-0 left-0 right-0 h-1 bg-purple-600 origin-left z-[60]"
        style={{ scaleX }}
      />

      <main className="relative">
        {/* Article Hero */}
        <header className="relative py-16 md:py-24 bg-gray-50/50">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            <nav className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-gray-400 mb-8">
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
              className="text-4xl md:text-6xl font-bold tracking-tight leading-[1.1] font-space text-gray-900 mb-8"
            >
              {post.title}
            </motion.h1>

            <div className="flex flex-wrap items-center gap-6 py-6 border-y border-gray-200/60">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-purple-100 flex items-center justify-center font-bold text-lg text-purple-600 border border-purple-200 shadow-sm">
                  {post.author_name?.charAt(0)}
                </div>
                <div>
                  {authorHref ? (
                    <Link href={authorHref} className="text-sm font-bold text-gray-900 hover:text-purple-600 transition-colors">{post.author_name}</Link>
                  ) : (
                    <p className="text-sm font-bold text-gray-900">{post.author_name}</p>
                  )}
                  {post.author_handle && (
                    <p className="text-xs font-medium text-gray-500">@{post.author_handle}</p>
                  )}
                </div>
              </div>

              <div className="h-8 w-px bg-gray-200 hidden sm:block"></div>

              <div className="flex items-center gap-6 text-sm font-semibold text-gray-500">
                <span className="flex items-center gap-2">
                  <Calendar size={16} className="text-gray-400" />
                  {post.published_at ? new Date(post.published_at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : 'Recently Published'}
                </span>
                <span className="flex items-center gap-2">
                  <Clock size={16} className="text-gray-400" />
                  {readingTime} min read
                </span>
              </div>
            </div>
          </div>
        </header>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-12 py-12">
            
            {/* Sidebar Share (Sticky Desktop) */}
            <aside className="hidden lg:block">
              <div className="sticky top-32 flex flex-col gap-4">
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 mb-2">Share</p>
                <button 
                  onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(post.title + ' ' + shareUrl)}`)}
                  className="w-12 h-12 rounded-2xl bg-white border border-gray-100 flex items-center justify-center text-gray-400 hover:bg-green-50 hover:text-green-600 hover:border-green-100 transition-all shadow-sm"
                  title="Share on WhatsApp"
                >
                  <MessageCircle size={20} />
                </button>
                <button 
                  onClick={() => window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(post.title)}&url=${encodeURIComponent(shareUrl)}`)}
                  className="w-12 h-12 rounded-2xl bg-white border border-gray-100 flex items-center justify-center text-gray-400 hover:bg-blue-50 hover:text-blue-400 hover:border-blue-100 transition-all shadow-sm"
                  title="Share on X"
                >
                  <Twitter size={18} />
                </button>
                <button 
                  onClick={copyLink}
                  className={`w-12 h-12 rounded-2xl border flex items-center justify-center transition-all shadow-sm ${copied ? 'bg-purple-600 border-purple-600 text-white' : 'bg-white border-gray-100 text-gray-400 hover:bg-purple-50 hover:text-purple-600 hover:border-purple-100'}`}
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
                  className="relative w-full aspect-[16/9] mb-12 rounded-[2.5rem] overflow-hidden shadow-2xl shadow-purple-900/10 border border-gray-100"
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
                className="prose prose-xl prose-purple max-w-none text-gray-800 font-sans leading-relaxed selection:bg-purple-100
                  prose-headings:font-space prose-headings:font-bold prose-headings:tracking-tight
                  prose-p:mb-8 prose-p:leading-[1.8]
                  prose-blockquote:border-l-4 prose-blockquote:border-purple-600 prose-blockquote:bg-purple-50 prose-blockquote:py-2 prose-blockquote:px-8 prose-blockquote:rounded-r-2xl prose-blockquote:italic
                  prose-img:rounded-3xl prose-img:shadow-lg
                  prose-a:text-purple-600 prose-a:font-bold !font-hindi"
                dangerouslySetInnerHTML={{ __html: sanitizeHtml(post.content) }}
              />

              {/* Author Footer Card */}
              <footer className="mt-20 pt-12 border-t border-gray-100">
                <div className="bg-gray-50 rounded-[2.5rem] p-8 md:p-12 flex flex-col md:flex-row items-center gap-8 border border-gray-100">
                  <div className="w-24 h-24 rounded-full bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center text-4xl font-black text-white shadow-xl shadow-purple-200">
                    {post.author_name?.charAt(0)}
                  </div>
                  <div className="text-center md:text-left flex-1">
                    <h4 className="text-2xl font-bold font-space text-gray-900 mb-2">Written by {post.author_name}</h4>
                    {authorHref && (
                      <div className="flex flex-wrap justify-center md:justify-start gap-4">
                        <Link
                          href={authorHref}
                          className="px-6 py-2 bg-white border border-gray-200 rounded-full text-xs font-black uppercase tracking-widest text-gray-700 hover:border-purple-600 hover:text-purple-600 transition-all"
                        >
                          लेखक के सभी लेख
                        </Link>
                      </div>
                    )}
                  </div>
                </div>
              </footer>

              {relatedPosts.length > 0 && (
                <section className="mt-16">
                  <h3 className="text-2xl font-bold font-space text-gray-900 mb-6">संबंधित लेख</h3>
                  <div className="space-y-6">
                    {relatedPosts.map((related: any) => (
                      <Link
                        key={related.id}
                        href={articleHref(related)}
                        className="flex gap-5 items-start bg-gray-50 rounded-3xl border border-gray-100 p-5 hover:shadow-md hover:border-purple-200 transition-all group"
                      >
                        {related.cover_image_url && (
                          <div className="relative w-28 h-20 shrink-0 rounded-2xl overflow-hidden bg-gray-100">
                            <Image src={related.cover_image_url} alt={related.title} fill sizes="112px" className="object-cover" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-[11px] font-bold uppercase tracking-widest text-purple-600 mb-1">{related.category_name}</p>
                          <h4 className="text-lg font-bold font-space leading-snug text-gray-900 group-hover:text-purple-600 transition-colors">{related.title}</h4>
                          {postExcerpt(related) && (
                            <p className="text-sm text-gray-500 mt-1 line-clamp-2">{postExcerpt(related)}</p>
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
      <div className="lg:hidden fixed bottom-0 left-0 right-0 bg-white/80 backdrop-blur-xl border-t border-gray-100 py-4 px-6 z-50 flex justify-between items-center shadow-[0_-10px_40px_rgba(0,0,0,0.05)]">
        <div className="flex items-center gap-2">
          <Share2 size={16} className="text-purple-600" />
          <span className="text-[10px] font-black uppercase tracking-widest text-gray-400">Share Story</span>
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
            className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${copied ? 'bg-purple-600 text-white' : 'bg-purple-50 text-purple-600'}`}
          >
            <LinkIcon size={16} />
          </button>
        </div>
      </div>

      <Footer />
    </div>
  );
}
