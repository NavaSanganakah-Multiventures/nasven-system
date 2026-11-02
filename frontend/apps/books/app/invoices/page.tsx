import type { Metadata } from 'next';
import { InvoicesView } from '@/components/invoices/invoices-view';

export const metadata: Metadata = {
  title: 'Invoice register',
};

export default async function InvoicesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const params = await searchParams;
  const query =
    typeof params.q === 'string' ? params.q : Array.isArray(params.q) ? params.q[0] ?? '' : '';

  return <InvoicesView key={query} initialQuery={query} />;
}
