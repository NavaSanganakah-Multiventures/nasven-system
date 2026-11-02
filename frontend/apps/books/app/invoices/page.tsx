import type { Metadata } from 'next';
import { InvoicesView } from '@/components/invoices/invoices-view';
import type { InvoiceStatusFilter } from '@/components/invoices/invoice-filters';
import { STATUS_OPTIONS } from '@/lib/constants';

export const metadata: Metadata = {
  title: 'Invoice register',
};

export default async function InvoicesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[]; status?: string | string[] }>;
}) {
  const params = await searchParams;
  const query =
    typeof params.q === 'string' ? params.q : Array.isArray(params.q) ? params.q[0] ?? '' : '';
  const rawStatus =
    typeof params.status === 'string'
      ? params.status
      : Array.isArray(params.status)
        ? params.status[0]
        : undefined;
  const status: InvoiceStatusFilter =
    rawStatus && STATUS_OPTIONS.includes(rawStatus as (typeof STATUS_OPTIONS)[number])
      ? (rawStatus as InvoiceStatusFilter)
      : 'ALL';

  return <InvoicesView key={`${query}:${status}`} initialQuery={query} initialStatus={status} />;
}
