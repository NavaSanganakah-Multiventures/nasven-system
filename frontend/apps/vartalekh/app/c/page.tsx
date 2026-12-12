import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { vartalekhFetch } from '@/lib/api-client';
import CategoryClient from './CategoryClient';

interface Props {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

function asArray(payload: any): any[] {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.categories)) return payload.categories;
  if (Array.isArray(payload?.posts)) return payload.posts;
  if (Array.isArray(payload?.data)) return payload.data;
  return [];
}

// Category + its published posts come from the central vartalekh module:
// GET /categories (find by slug), then GET /posts for the category. The
// posts list is filtered/paginated client-side when the backend ignores
// the category/page query parameters.
async function getCategoryData(slug: string, pageNum: number = 1) {
  const limit = 12;

  let category: any = null;
  try {
    const catRes = await vartalekhFetch('/categories');
    if (catRes.ok) {
      const cats = asArray(await catRes.json().catch(() => null));
      category = cats.find((c: any) => c.slug === slug) || null;
    }
  } catch {
    category = null;
  }
  if (!category) return null;

  let posts: any[] = [];
  let total: number | null = null;
  try {
    const query = new URLSearchParams({
      category: slug,
      limit: String(limit),
      page: String(pageNum),
    });
    const postsRes = await vartalekhFetch(`/posts?${query.toString()}`);
    if (postsRes.ok) {
      const payload: any = await postsRes.json().catch(() => null);
      posts = asArray(payload);
      if (typeof payload?.total === 'number') total = payload.total;
    }
  } catch {
    posts = [];
  }

  // Fall back to filtering the full published list when the backend did not
  // apply the category filter (every returned post belongs to the category).
  const belongs = (p: any) =>
    String(p.category_id) === String(category.id) ||
    p.category_slug === slug ||
    p.category_name === category.name;
  if (posts.length === 0 || !posts.some(belongs)) {
    try {
      const allRes = await vartalekhFetch('/posts?limit=100');
      if (allRes.ok) {
        const all = asArray(await allRes.json().catch(() => null)).filter(belongs);
        posts = all;
        total = all.length;
      }
    } catch {
      // keep whatever the filtered call returned
    }
  }

  if (total === null) total = posts.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const pagePosts = posts.length > limit ? posts.slice((pageNum - 1) * limit, pageNum * limit) : posts;

  return {
    category: category as any,
    posts: pagePosts as any[],
    total,
    page: pageNum,
    totalPages,
  };
}

import { BASE_URL } from '@/lib/seo';

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const resolvedSearchParams = await searchParams;
  // Handle /c?c=slug OR /c?=slug (where key is empty string)
  const slug = (resolvedSearchParams.c as string) || (resolvedSearchParams.cat as string) || (resolvedSearchParams[''] as string);

  if (!slug) {
    return { title: 'Categories | VartaLekh' };
  }

  const data = await getCategoryData(slug);
  if (!data) {
    return { title: 'Not Found | VartaLekh' };
  }

  const url = `${BASE_URL}/c?c=${slug}`;

  return {
    title: `${data.category.name} | VartaLekh`,
    description: `Browse the latest articles in ${data.category.name} on VartaLekh.`,
    alternates: {
      canonical: url,
    },
    openGraph: {
      title: data.category.name,
      description: `Articles related to ${data.category.name}`,
      url: url,
      type: 'website',
    },
  };
}

export default async function CategoryPage({ searchParams }: Props) {
  const resolvedSearchParams = await searchParams;

  const slug = (resolvedSearchParams.c as string) ||
               (resolvedSearchParams.cat as string) ||
               (resolvedSearchParams[''] as string);
  const pageNum = Math.max(1, parseInt((resolvedSearchParams.page as string) || '1'));

  if (!slug) {
    return notFound();
  }

  const data = await getCategoryData(slug, pageNum);

  if (!data) {
    return notFound();
  }

  return (
    <CategoryClient
      category={data.category}
      posts={data.posts}
      total={data.total}
      page={data.page}
      totalPages={data.totalPages}
    />
  );
}
