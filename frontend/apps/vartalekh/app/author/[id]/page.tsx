import { Metadata } from 'next';
import AuthorContent from './AuthorContent';
import { vartalekhFetch } from '@/lib/api-client';
import { BASE_URL, generatePersonSchema } from '@/lib/seo';

interface Props {
  params: Promise<{ id: string }>;
}

// Author data comes from the central vartalekh module
// (GET /api/v1/vartalekh/authors/:id -> { author, posts }).
async function getAuthorData(id: string) {
  try {
    const res = await vartalekhFetch(`/authors/${encodeURIComponent(id)}`);
    if (!res.ok) return null;
    const payload: any = await res.json().catch(() => null);
    const author = payload?.author || payload;
    if (!author || !(author.id || author.name)) return null;
    return author as any;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const resolvedParams = await params;
  const author = await getAuthorData(resolvedParams.id);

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
  const author = await getAuthorData(resolvedParams.id);
  const jsonLd = author ? generatePersonSchema(author) : null;

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      )}
      <AuthorContent />
    </>
  );
}
