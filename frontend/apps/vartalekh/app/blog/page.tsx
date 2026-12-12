import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import BlogSearch from '@/components/BlogSearch';
import { vartalekhFetch } from '@/lib/api-client';

// ISR: the archive list is public; the API sends s-maxage headers and this
// page revalidates every 5 minutes, so repeat visits skip the round trip.
export const revalidate = 300;

async function getPosts() {
  try {
    const res = await vartalekhFetch('/posts?limit=100');
    if (!res.ok) return { posts: [] as any[], error: true };
    const data: any = await res.json().catch(() => null);
    if (!Array.isArray(data)) return { posts: [] as any[], error: true };
    return { posts: data, error: false };
  } catch {
    return { posts: [] as any[], error: true };
  }
}

export default async function BlogPage() {
  const { posts, error } = await getPosts();

  return (
    <div className="min-h-screen bg-white text-gray-900">
      <Navbar />
      <main className="max-w-6xl mx-auto px-4 py-10">
        {error ? (
          <>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
              <div>
                <h1 className="text-4xl font-bold font-space">Blog Archive</h1>
                <p className="text-gray-500 mt-1">All published posts in one place.</p>
              </div>
            </div>
            <div className="py-20 px-6 text-center bg-gray-50/50 rounded-[3rem] border border-dashed border-gray-200">
              <p className="text-base font-medium text-gray-600 mb-6">लेख लोड नहीं हो सके। अपना इंटरनेट कनेक्शन जाँचकर पेज रीफ़्रेश करें।</p>
              <a
                href="/blog"
                className="inline-block px-6 py-2.5 bg-gray-900 text-white rounded-xl text-sm font-bold hover:bg-purple-600 transition-all"
              >
                फिर से प्रयास करें
              </a>
            </div>
          </>
        ) : (
          <BlogSearch posts={posts} />
        )}
      </main>
      <Footer />
    </div>
  );
}
