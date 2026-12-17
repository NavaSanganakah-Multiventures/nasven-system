import Link from 'next/link';
import Image from 'next/image';
import { ArrowUpRight, Sparkles, TrendingUp, Circle, PenLine } from 'lucide-react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import PublisherCta from '@/components/PublisherCta';
import { articleHref, postExcerpt } from '@/lib/utils';
import { vartalekhFetch } from '@/lib/api-client';

// ISR: homepage content is public and changes rarely; the API also sends
// s-maxage cache headers, so repeat visits are served from the edge.
export const revalidate = 300;

async function getHomeData() {
  const [settingsRes, categoriesRes, postsRes] = await Promise.all([
    vartalekhFetch('/settings').catch(() => null),
    vartalekhFetch('/categories').catch(() => null),
    vartalekhFetch('/posts?limit=6').catch(() => null),
  ]);

  const settings = settingsRes?.ok ? await settingsRes.json().catch(() => null) : null;
  const categories = categoriesRes?.ok
    ? await categoriesRes.json().catch(() => [])
    : [];
  const cats = Array.isArray(categories)
    ? categories
    : Array.isArray((categories as any)?.categories)
      ? (categories as any).categories
      : [];

  let posts: any[] = [];
  let postsError = false;
  if (!postsRes?.ok) {
    postsError = true;
  } else {
    const data: any = await postsRes.json().catch(() => null);
    const list = Array.isArray(data) ? data : Array.isArray(data?.posts) ? data.posts : null;
    if (list === null) postsError = true;
    else posts = list;
  }

  return { settings, categories: cats, posts, postsError };
}

export default async function Home() {
  const { settings, categories, posts, postsError } = await getHomeData();

  return (
    <div className="min-h-screen bg-surface text-foreground font-sans selection:bg-purple-200">
      <Navbar />

      <main>
        {/* Abstract Hero Section */}
        <section className="relative pt-20 pb-32 overflow-hidden">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-full max-w-7xl">
            <div className="absolute top-20 left-10 w-72 h-72 bg-purple-200/50 rounded-full blur-[120px]"></div>
            <div className="absolute bottom-10 right-10 w-96 h-96 bg-blue-100/50 rounded-full blur-[140px]"></div>
          </div>

          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
            <div className="flex flex-col items-center text-center max-w-4xl mx-auto">
              <div className="inline-flex items-center gap-2 px-4 py-2 bg-purple-50 rounded-full text-purple-600 text-xs font-bold uppercase tracking-widest mb-8 border border-purple-100 shadow-sm animate-bounce">
                <Sparkles size={14} /> New Era of Publishing
              </div>
              <h1 className="text-6xl md:text-8xl font-bold tracking-tight leading-[1.05] font-space mb-8">
                {settings?.site_title || 'VartaLekh'} <br/>
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-600 via-blue-600 to-indigo-600">
                  Ideation Hub.
                </span>
              </h1>
              <p className="text-xl md:text-2xl text-muted font-medium mb-10 leading-relaxed max-w-2xl">
                {settings?.site_description || 'Explore curated articles on education, technology, current affairs, and modern lifestyle.'}
              </p>

              <div className="mb-10 flex justify-center">
                <PublisherCta size="lg" />
              </div>

              <div className="flex flex-wrap justify-center gap-3">
                {categories.map((cat: any) => (
                  <Link
                    key={cat.id}
                    href={`/c?c=${cat.slug}`}
                    className="px-6 py-2.5 bg-surface/40 backdrop-blur-md border border-surface-2 rounded-full text-sm font-bold hover:bg-surface hover:shadow-lg hover:border-purple-200 transition-all text-text-soft shadow-sm"
                  >
                    {cat.name}
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          {/* Featured Header */}
          <div className="flex justify-between items-end mb-12 border-b border-surface-2 pb-6">
            <div>
              <h2 className="text-3xl font-bold tracking-tight font-space flex items-center gap-3">
                <TrendingUp size={28} className="text-purple-600" />
                Latest Insights
              </h2>
              <p className="text-muted text-sm font-medium mt-1">Curated knowledge from the edge.</p>
            </div>
            <Link href="/blog" className="text-sm font-bold text-muted hover:text-purple-600 transition-colors hidden sm:block">View Archive &rarr;</Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-10">
            {posts.map((post, i) => {
              const safeSlug = articleHref(post);
              const displayDate = post.published_at;

              return (
                <article key={post.id} className="group relative flex flex-col bg-surface rounded-[2.5rem] border border-surface-2 overflow-hidden hover:shadow-[0_20px_50px_rgba(100,100,255,0.08)] transition-all duration-500 hover:-translate-y-2">
                  <a href={safeSlug} className="block relative h-64 w-full overflow-hidden">
                    <div className="absolute top-4 left-4 z-10 px-4 py-1.5 bg-surface/90 backdrop-blur-md rounded-full text-[10px] font-black uppercase tracking-widest text-purple-700 shadow-sm border border-purple-50">
                      {post.category_name}
                    </div>
                    {post.cover_image_url ? (
                      <Image src={post.cover_image_url} alt={post.title} fill sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw" className="object-cover transition-transform duration-700 group-hover:scale-110" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-background text-purple-100">
                        <span className="font-space font-bold text-8xl opacity-10">{i + 1}</span>
                      </div>
                    )}
                  </a>

                  <div className="flex-1 flex flex-col p-8">
                    <div className="flex items-center gap-3 mb-4 text-[11px] font-bold text-muted uppercase tracking-widest">
                      <Circle size={8} className="text-purple-600 animate-pulse" />
                      {displayDate ? new Date(displayDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Recently Published'}
                    </div>

                    <h3 className="text-2xl font-bold mb-4 font-space leading-tight group-hover:text-purple-600 transition-colors">
                      <a href={safeSlug}>
                        {post.title}
                      </a>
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
                    <a href={safeSlug} className="w-10 h-10 rounded-full border border-surface-2 flex items-center justify-center text-muted group-hover:bg-purple-600 group-hover:text-accent-contrast group-hover:border-purple-600 transition-all">
                      <ArrowUpRight size={18} />
                    </a>
                  </div>
                </div>
              </article>
            );
          })}

            {!postsError && posts.length === 0 && (
              <div className="col-span-full py-20 px-6 text-center bg-background/50 rounded-[3rem] border border-dashed border-line">
                <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-purple-100 text-purple-600">
                  <PenLine size={28} />
                </div>
                <h3 className="text-2xl md:text-3xl font-bold font-space tracking-tight text-foreground mb-4">अभी कोई लेख प्रकाशित नहीं हुआ है</h3>
                <p className="text-muted font-medium leading-relaxed max-w-xl mx-auto mb-8">
                  VartaLekh पर पहला लेख आपका हो सकता है। कोई भी व्यक्ति publisher बनकर यहाँ लिख सकता है — मुफ़्त खाता बनाएँ, अपना @username तय करें, और लिखना शुरू करें। लेख समीक्षा के बाद प्रकाशित होता है।
                </p>
                <PublisherCta size="lg" />
              </div>
            )}

            {postsError && (
              <div className="col-span-full py-20 px-6 text-center bg-background/50 rounded-[3rem] border border-dashed border-line">
                <p className="text-base font-medium text-text-soft mb-6">लेख लोड नहीं हो सके। अपना इंटरनेट कनेक्शन जाँचकर पेज रीफ़्रेश करें।</p>
                <Link
                  href="/"
                  className="inline-block px-6 py-2.5 bg-foreground text-accent-contrast rounded-xl text-sm font-bold hover:bg-purple-600 transition-all"
                >
                  फिर से प्रयास करें
                </Link>
              </div>
            )}
          </div>
        </section>

        {/* Publisher onboarding — always visible */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold tracking-tight font-space">प्रकाशक कैसे बनें?</h2>
            <p className="text-muted text-sm font-medium mt-2">तीन आसान कदमों में VartaLekh पर अपना पहला लेख प्रकाशित करें।</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto">
            <div className="bg-surface rounded-3xl border border-surface-2 p-8 shadow-sm">
              <div className="w-11 h-11 rounded-full bg-purple-100 text-purple-700 flex items-center justify-center font-black text-lg mb-5">1</div>
              <h3 className="text-xl font-bold font-space mb-2">मुफ़्त खाता बनाएँ</h3>
              <p className="text-sm text-muted font-medium leading-relaxed">एक ही NASVEN खाता हर जगह चलता है — VartaLekh समेत सभी NASVEN sites पर इसी खाते से लॉगिन करें।</p>
            </div>
            <div className="bg-surface rounded-3xl border border-surface-2 p-8 shadow-sm">
              <div className="w-11 h-11 rounded-full bg-purple-100 text-purple-700 flex items-center justify-center font-black text-lg mb-5">2</div>
              <h3 className="text-xl font-bold font-space mb-2">Publisher नाम तय करें</h3>
              <p className="text-sm text-muted font-medium leading-relaxed">@username से आपकी पहचान बनेगी — लेखक पृष्ठ और लेखों पर यही नाम दिखेगा।</p>
            </div>
            <div className="bg-surface rounded-3xl border border-surface-2 p-8 shadow-sm">
              <div className="w-11 h-11 rounded-full bg-purple-100 text-purple-700 flex items-center justify-center font-black text-lg mb-5">3</div>
              <h3 className="text-xl font-bold font-space mb-2">लिखें और प्रकाशित करें</h3>
              <p className="text-sm text-muted font-medium leading-relaxed">लेख समीक्षा के बाद live होगा — आपका लिखा हुआ पाठकों तक पहुँचेगा।</p>
            </div>
          </div>

          <div className="mt-10 flex justify-center">
            <PublisherCta size="lg" />
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
