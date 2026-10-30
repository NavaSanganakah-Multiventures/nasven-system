import { notFound } from 'next/navigation';
import { getDictionary } from '@/lib/dictionaries';
import { PageClient } from './page-client';

const supportedLocales = ['en', 'hi'] as const;
type Locale = (typeof supportedLocales)[number];

export async function generateStaticParams() {
  return supportedLocales.map((lang) => ({ lang }));
}

export default async function Home(props: { params: Promise<{ lang: string }> }) {
  const params = await props.params;

  if (!supportedLocales.includes(params.lang as Locale)) {
    notFound();
  }

  const lang = params.lang as Locale;
  const dict = await getDictionary(lang);

  return <PageClient lang={lang} dict={dict} />;
}
