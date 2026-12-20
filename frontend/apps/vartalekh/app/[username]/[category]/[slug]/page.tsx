import { Metadata } from 'next';
import { Suspense } from 'react';
import { notFound, permanentRedirect } from 'next/navigation';
import ArticleClient from './ArticleClient';
import { vartalekhFetch } from '@/lib/api-client';
import { articleHref, htmlToPlainText } from '@/lib/utils';
import { ArticleSkeleton } from '@/components/Skeleton';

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

/** Next hands us the raw first segment, which already carries the leading '@'. */
function authorHandle(segment: string | undefined): string {
  return String(segment ?? '').replace(/^@+/, '');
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
    ? `/@${authorHandle(resolvedParams.username)}/${resolvedParams.category}/a?a=${articleId}`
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

  // Phase 1 note: the old fallback fetched /posts?limit=100 and matched by
  // slug — but list rows are now slim (no full `content`), so a list hit
  // could never render the article correctly anyway. All real candidates
  // above hit the detail endpoint directly; anything else is a genuine
  // not-found. This also removes a duplicate full-list scan per request.
  return null;
}

// Related reading: same-category published posts from the public list
// endpoint (GET /posts?category=<slug>), excluding the current post.
// Frontend-only — the list API already returns everything a card needs;
// any failure simply renders no related section.
async function fetchRelatedPosts(post: any): Promise<any[]> {
  const categorySlug = typeof post?.category_slug === 'string' ? post.category_slug.trim() : '';
  if (!categorySlug || categorySlug === 'uncategorized' || !post?.id) return [];
  try {
    const res = await vartalekhFetch(`/posts?category=${encodeURIComponent(categorySlug)}&limit=4`);
    if (!res.ok) return [];
    const payload: any = await res.json().catch(() => null);
    const list = Array.isArray(payload) ? payload : Array.isArray(payload?.posts) ? payload.posts : [];
    return list.filter((p: any) => String(p?.id) !== String(post.id)).slice(0, 3);
  } catch {
    return [];
  }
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

  const description = htmlToPlainText(post.content || '').substring(0, 160) + '...';
  // Canonical/OG URL always point at the post's own canonical path. Using the
  // raw route segments produced a double '@' (`/@/@handle/...`).
  const url = `${BASE_URL}${articleHref(post)}`;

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

  // Canonicalise: the detail endpoint resolves a slug under ANY author /
  // category segment, so /@someone-else/wrong-cat/<slug> used to render the
  // real article (duplicate content + a link that misattributes authorship).
  // Send such URLs to the post's own canonical path.
  const canonical = articleHref(post);
  const canonicalPath = canonical.split('?')[0] || canonical;
  // Next may already hand us a decoded segment; a literal '%' in a slug must
  // never turn this into a URIError 500.
  const safeDecode = (value: string) => {
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  };
  const requested = `/@${authorHandle(safeDecode(resolvedParams.username))}/${safeDecode(
    resolvedParams.category
  )}/${safeDecode(resolvedParams.slug)}`;
  // Compare paths only: a legacy `?a=` canonical keeps the very same path,
  // so this can never ping-pong between the two forms.
  if (canonicalPath.toLowerCase() !== requested.toLowerCase()) {
    permanentRedirect(canonical);
  }

  const jsonLd = post ? generateArticleSchema(post) : null;
  const relatedPosts = post ? await fetchRelatedPosts(post) : [];

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
        />
      )}
      <Suspense fallback={<ArticleSkeleton label="लेख लोड हो रहा है…" />}>
        <ArticleClient
          initialPost={post}
          relatedPosts={relatedPosts}
        />
      </Suspense>
    </>
  );
}
