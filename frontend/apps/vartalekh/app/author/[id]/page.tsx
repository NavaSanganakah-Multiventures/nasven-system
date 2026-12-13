import { Metadata } from 'next';
import AuthorContent from './AuthorContent';
import { vartalekhFetch } from '@/lib/api-client';
import { BASE_URL, generatePersonSchema } from '@/lib/seo';

interface Props {
  params: Promise<{ id: string }>;
}

// ISR: author pages are public; revalidate with the list endpoints.
export const revalidate = 300;

// Author data comes from the central vartalekh module
// (GET /api/v1/vartalekh/authors/:id -> { author, posts }). One fetch
// feeds both metadata and the page body (React cache dedupes the two
// calls) — previously the client component fetched the same payload again.
import { cache } from 'react';

const getAuthorData = cache(async (id: string) => {
  try {
    const res = await vartalekhFetch(`/authors/${encodeURIComponent(id)}`);
    if (!res.ok) return null;
    const payload: any = await res.json().catch(() => null);
    const author = payload?.author || payload;
    if (!author || !(author.id || author.name)) return null;
    return {
      author: author as any,
      posts: Array.isArray(payload?.posts) ? (payload.posts as any[]) : [],
    };
  } catch {
    return null;
  }
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const resolvedParams = await params;
  const data = await getAuthorData(resolvedParams.id);
  const author = data?.author;

  if (!author) {
    return { title: 'Author Not Found | VartaLekh' };
  }

  return {
    title: `${author.name} | Author at VartaLekh`,
    description: `Read articles by ${author.name} on VartaLekh.`,
    openGraph: {
      title: author.name,
      description: `Author profile of ${author.name}`,
      url: `${BASE_URL}/author/${author.id}`,
      type: 'profile',
    },
  };
}

export default async function Page({ params }: Props) {
  const resolvedParams = await params;
  const data = await getAuthorData(resolvedParams.id);
  const jsonLd = data?.author ? generatePersonSchema(data.author) : null;

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
        />
      )}
      <AuthorContent author={data?.author ?? null} posts={data?.posts ?? []} />
    </>
  );
}
