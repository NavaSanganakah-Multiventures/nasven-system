import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DocsPage, DocsTitle, DocsDescription } from 'fumadocs-ui/layouts/docs/page';
import { source } from '@/lib/source';

function fallbackTitle(slugs: string[]): string {
  const last = slugs[slugs.length - 1] ?? 'index';
  return last
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export default async function Page(props: {
  params: Promise<{ slug?: string[] }>;
}) {
  const params = await props.params;
  const page = source.getPage(params.slug);
  if (!page) notFound();

  const data = await page.data.load();
  const MDX = data.body;
  const title = page.data.title ?? fallbackTitle(params.slug ?? []);

  return (
    <DocsPage toc={data.toc} full={page.slugs.length === 0}>
      <DocsTitle>{title}</DocsTitle>
      {page.data.description ? <DocsDescription>{page.data.description}</DocsDescription> : null}
      <MDX />
    </DocsPage>
  );
}

export async function generateStaticParams() {
  return source.generateParams();
}

export async function generateMetadata(props: {
  params: Promise<{ slug?: string[] }>;
}): Promise<Metadata> {
  const params = await props.params;
  const page = source.getPage(params.slug);
  if (!page) notFound();

  return {
    title: page.data.title ?? fallbackTitle(params.slug ?? []),
    description: page.data.description,
  };
}
