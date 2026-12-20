import Link from 'next/link';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import BlogSearch from '@/components/BlogSearch';
import { vartalekhFetch } from '@/lib/api-client';

// The unfiltered archive is ISR'd (revalidate=300; the API also sends
// s-maxage headers). A ?q= search is per-request server-side text search
// (GET /posts?search=, title+content) — using searchParams makes this
// route dynamic only when a query is actually present at request time.
export const revalidate = 300;

interface Props {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

async function getPosts(query: string, tag: string) {
  try {
    const params = new URLSearchParams({ limit: '100' });
    // Backend public list param is `search` (title/content text search);
    // the URL param exposed to readers is `q`. Tag chips link here as
    // /blog?tag=<slug>; the list API filters by the same `tag` param.
    if (query) params.set('search', query);
    if (tag) params.set('tag', tag);
    const res = await vartalekhFetch(`/posts?${params.toString()}`);
    if (!res.ok) return { posts: [] as any[], error: true };
    const data: any = await res.json().catch(() => null);
    const list = Array.isArray(data) ? data : Array.isArray(data?.posts) ? data.posts : null;
    if (!list) return { posts: [] as any[], error: true };
    return { posts: list, error: false };
  } catch {
    return { posts: [] as any[], error: true };
  }
}

export default async function BlogPage({ searchParams }: Props) {
  const resolved = await searchParams;
  const rawQuery = resolved.q ?? resolved.search;
  const query = (Array.isArray(rawQuery) ? rawQuery[0] : rawQuery || '').trim();
  const rawTag = resolved.tag;
  const tag = (Array.isArray(rawTag) ? rawTag[0] : rawTag || '').trim();
  const { posts, error } = await getPosts(query, tag);

  return (
    <div className="min-h-screen bg-surface text-foreground">
      <Navbar />
      <main className="max-w-6xl mx-auto px-4 py-10">
        {error ? (
          <>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
              <div>
                <h1 className="text-4xl font-bold font-space">Blog Archive</h1>
                <p className="text-muted mt-1">All published posts in one place.</p>
              </div>
            </div>
            <div className="py-20 px-6 text-center bg-background/50 rounded-[3rem] border border-dashed border-line">
              <p className="text-base font-medium text-text-soft mb-6">लेख लोड नहीं हो सके। अपना इंटरनेट कनेक्शन जाँचकर पेज रीफ़्रेश करें।</p>
              <Link
                href="/blog"
                className="inline-block px-6 py-2.5 bg-foreground text-accent-contrast rounded-xl text-sm font-bold hover:bg-purple-600 transition-all"
              >
                फिर से प्रयास करें
              </Link>
            </div>
          </>
        ) : (
          <BlogSearch posts={posts} initialQuery={query} />
        )}
      </main>
      <Footer />
    </div>
  );
}
