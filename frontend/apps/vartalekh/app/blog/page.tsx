"use client";
import { vartalekhFetch } from '@/lib/api-client';
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { articleHref } from "@/lib/utils";
export default function BlogPage() {
  const [posts, setPosts] = useState<any[]>([]);
  const [query, setQuery] = useState("");
  useEffect(() => { vartalekhFetch('/posts?limit=100').then((res) => res.json()).then((data) => setPosts(Array.isArray(data) ? data : [])).catch(() => {}); }, []);
  const filteredPosts = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return posts;
    return posts.filter((p) => `${p.title} ${p.category_name} ${p.author_name}`.toLowerCase().includes(q));
  }, [posts, query]);
  return <div className="min-h-screen bg-white text-gray-900"><Navbar /><main className="max-w-6xl mx-auto px-4 py-10"><div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8"><div><h1 className="text-4xl font-bold font-space">Blog Archive</h1><p className="text-gray-500 mt-1">All published posts in one place.</p></div><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search posts..." className="w-full sm:w-72 border border-gray-200 rounded-xl px-4 py-2" /></div><div className="grid gap-6 md:grid-cols-2">{filteredPosts.map((post) => <article key={post.id} className="border border-gray-100 rounded-2xl overflow-hidden hover:shadow-lg transition-shadow">{post.cover_image_url && <div className="relative h-52 w-full"><Image src={post.cover_image_url} alt={post.title} fill className="object-cover" /></div>}<div className="p-6"><p className="text-xs uppercase tracking-wider text-purple-600 font-bold">{post.category_name}</p><h2 className="text-2xl font-bold mt-2 mb-2">{post.title}</h2><p className="text-sm text-gray-500 mb-4">By {post.author_name}</p><Link href={articleHref(post)} className="text-sm font-bold text-purple-600">Read full post →</Link></div></article>)}</div></main><Footer /></div>;
}
