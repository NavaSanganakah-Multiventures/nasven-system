import { Metadata } from 'next';
import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import ArticleClient from './ArticleClient';
import { vartalekhFetch } from '@/lib/api-client';

type RouteParams = {
  params: Promise<{
    username: string;
    category: string;
    slug: string;
  }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

function unwrapPost(payload: any): any | null {
  const post = payload?.post || payload?.data || payload;
  if (!post || typeof post !== 'object' || !post.title) return null;
  return post;
}

async function fetchPostByIdOrSlug(idOrSlug: string) {
  try {
    const res = await vartalekhFetch(`/posts/${encodeURIComponent(idOrSlug)}`);
    if (!res.ok) return null;
    return unwrapPost(await res.json().catch(() => null));
  } catch {
    return null;
  }
}

// Published article from the central vartalekh module
// (GET /api/v1/vartalekh/posts/:idOrSlug). Canonical URL is
// /@{author_handle}/{category_slug}/{slug} — the third route segment is the
// stored slug. Legacy /@<author>/<category>/a?a=<slug-part> URLs still
// resolve via the `a` query param as a fallback.
async function getPostData(resolvedParams: any, searchParams: any) {
  const slugParam = resolvedParams.slug as string | undefined;
  const articleId = searchParams.a as string | undefined;
  const expectedSlug = articleId
    ? `/@${resolvedParams.username}/${resolvedParams.category}/a?a=${articleId}`
    : null;

  const candidates = [
    slugParam && slugParam !== 'a' ? slugParam : null,
    articleId || null,
    expectedSlug,
  ].filter(Boolean) as string[];

  for (const candidate of candidates) {
    const post = await fetchPostByIdOrSlug(candidate);
    if (post) return post;
  }

  try {
    const res = await vartalekhFetch('/posts?limit=100');
    if (res.ok) {
      const payload: any = await res.json().catch(() => null);
      const posts = Array.isArray(payload) ? payload : payload?.posts || [];
      const found = posts.find(
        (p: any) =>
          p.slug === slugParam ||
          (articleId && p.slug === String(articleId)) ||
          (expectedSlug && p.slug === expectedSlug) ||
          (articleId && String(p.slug || '').endsWith(`?a=${articleId}`))
      );
      if (found) return found;
    }
  } catch {
    // fall through to not-found
  }

  return null;
}

export const revalidate = 300;

import { BASE_URL, generateArticleSchema } from '@/lib/seo';

export async function generateMetadata({ params, searchParams }: RouteParams): Promise<Metadata> {
  const resolvedParams = await params;
  const resolvedSearchParams = await searchParams;
  const post: any = await getPostData(resolvedParams, resolvedSearchParams);

  if (!post) {
    return {
      title: 'Article Not Found | VartaLekh',
      description: 'The requested article could not be found.'
    };
  }

  const description = (post.content || '').replace(/<[^>]*>/g, '').substring(0, 160) + '...';
  const url = `${BASE_URL}/@${resolvedParams.username}/${resolvedParams.category}/${resolvedParams.slug}${resolvedSearchParams.a ? `?a=${resolvedSearchParams.a}` : ''}`;

  return {
    title: post.title,
    description: description,
    alternates: {
      canonical: url,
    },
    openGraph: {
      title: post.title,
      description: description,
      url: url,
      siteName: 'VartaLekh',
      images: post.cover_image_url ? [{ url: post.cover_image_url, width: 1200, height: 630, alt: post.title }] : [],
      type: 'article',
      publishedTime: post.published_at || post.updated_at,
      authors: [post.author_name],
    },
    twitter: {
      card: 'summary_large_image',
      title: post.title,
      description: description,
      images: post.cover_image_url ? [post.cover_image_url] : [],
    },
  };
}

export default async function ArticlePage({ params, searchParams }: RouteParams) {
  const resolvedParams = await params;
  const resolvedSearchParams = await searchParams;
  const post = await getPostData(resolvedParams, resolvedSearchParams);

  if (!post) {
    notFound();
  }

  const jsonLd = post ? generateArticleSchema(post) : null;

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      )}
      <Suspense fallback={<div className="min-h-screen bg-gray-50 flex items-center justify-center font-semibold text-gray-400">Loading Article...</div>}>
        <ArticleClient
          initialPost={post}
        />
      </Suspense>
    </>
  );
}
