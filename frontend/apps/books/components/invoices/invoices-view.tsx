'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronLeft, ChevronRight, Download, FileText, Plus, SearchX } from 'lucide-react';
import { PageHeader } from '@/components/ui/page-header';
import { Button, buttonStyles } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { TableSkeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/error-state';
import { InvoiceFilters, type InvoiceStatusFilter } from './invoice-filters';
import { InvoiceTable } from './invoice-table';
import type { InvoiceSort } from '@/lib/analytics';
import { computeMetrics, filterAndSortInvoices } from '@/lib/analytics';
import { useInvoices } from '@/lib/invoices-context';
import { downloadCsv, formatDateTime, formatINR, grandTotal, toNumber } from '@/lib/format';
import type { Invoice } from '@/lib/types';
import { useToast } from '@/components/toast';

const PAGE_SIZE = 12;

export function InvoicesView({ initialQuery = '' }: { initialQuery?: string }) {
  const router = useRouter();
  const { invoices, loading, error, refresh, lastUpdated } = useInvoices();
  const { toast } = useToast();
  const [query, setQuery] = useState(initialQuery);
  const [status, setStatus] = useState<InvoiceStatusFilter>('ALL');
  const [sort, setSort] = useState<InvoiceSort>('newest');
  const [page, setPage] = useState(1);

  const filtered = useMemo(
    () => filterAndSortInvoices(invoices, query, status, sort),
    [invoices, query, status, sort]
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const rows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const metrics = useMemo(() => computeMetrics(invoices), [invoices]);
  const filteredTotal = filtered.reduce((sum, invoice) => sum + grandTotal(invoice), 0);
  const filteredOutstanding = filtered
    .filter((invoice) => invoice.status === 'ISSUED')
    .reduce((sum, invoice) => sum + grandTotal(invoice), 0);

  function clearFilters() {
    setQuery('');
    setStatus('ALL');
    setSort('newest');
    setPage(1);
    router.replace('/invoices');
  }

  function handleQueryChange(value: string) {
    setQuery(value);
    setPage(1);
  }

  function handleStatusChange(value: InvoiceStatusFilter) {
    setStatus(value);
    setPage(1);
  }

  function handleSortChange(value: InvoiceSort) {
    setSort(value);
    setPage(1);
  }

  function exportCsv() {
    if (filtered.length === 0) return;
    const header = [
      'Invoice Number',
      'Customer',
      'Invoice Date',
      'Status',
      'Taxable Amount',
      'GST Amount',
      'Grand Total',
    ];
    const body = filtered.map((invoice) => [
      invoice.invoice_number,
      invoice.customer_name,
      invoice.created_at,
      invoice.status,
      toNumber(invoice.total_amount).toFixed(2),
      toNumber(invoice.tax_amount).toFixed(2),
      grandTotal(invoice).toFixed(2),
    ]);
    downloadCsv(`nasven-books-invoices-${new Date().toISOString().slice(0, 10)}.csv`, [
      header,
      ...body,
    ]);
    toast({
      title: 'Invoice register exported',
      description: `${filtered.length} live ${filtered.length === 1 ? 'record' : 'records'} written to CSV.`,
      tone: 'success',
    });
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="GST invoice register"
        title="Every invoice, in order."
        description={
          lastUpdated
            ? `Live register, last synced ${formatDateTime(lastUpdated)}. Search, filter and inspect the records held by the Books API.`
            : 'Search, filter and inspect the live records held by the Books API.'
        }
        actions={
          <>
            <Button variant="secondary" size="md" onClick={exportCsv} disabled={filtered.length === 0}>
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
            <Link href="/invoices/new" className={buttonStyles({ variant: 'primary', size: 'md' })}>
              <Plus className="h-4 w-4" />
              New invoice
            </Link>
          </>
        }
      />

      {error ? <ErrorState message={error} onRetry={() => void refresh()} /> : null}

      <InvoiceFilters
        query={query}
        onQueryChange={handleQueryChange}
        status={status}
        onStatusChange={handleStatusChange}
        sort={sort}
        onSortChange={handleSortChange}
      />

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-600">
        <span>
          <span className="font-medium text-slate-300">{filtered.length}</span> matching{' '}
          {filtered.length === 1 ? 'invoice' : 'invoices'}
        </span>
        <span className="hidden sm:inline text-slate-700">·</span>
        <span>
          Value <span className="tabular font-medium text-slate-300">{formatINR(filteredTotal)}</span>
        </span>
        <span className="hidden sm:inline text-slate-700">·</span>
        <span>
          Outstanding{' '}
          <span className="tabular font-medium text-due/80">{formatINR(filteredOutstanding)}</span>
        </span>
        {metrics.draftCount > 0 ? (
          <>
            <span className="hidden sm:inline text-slate-700">·</span>
            <span>{metrics.draftCount} drafts held back</span>
          </>
        ) : null}
      </div>

      {loading ? (
        <TableSkeleton rows={8} />
      ) : invoices.length === 0 ? (
        <div className="surface rounded-2xl">
          <EmptyState
            icon={FileText}
            title="No invoices yet"
            description="The register is empty for this organization. Create the first GST invoice to begin the ledger."
            action={
              <Link href="/invoices/new" className={buttonStyles({ variant: 'primary', size: 'md' })}>
                <Plus className="h-4 w-4" />
                Create first invoice
              </Link>
            }
          />
        </div>
      ) : filtered.length === 0 ? (
        <div className="surface rounded-2xl">
          <EmptyState
            icon={SearchX}
            title="No matching invoices"
            description="No record matches the current search and status filters. Clear them to view the full register."
            action={
              <Button variant="secondary" size="md" onClick={clearFilters}>
                Clear filters
              </Button>
            }
          />
        </div>
      ) : (
        <>
          <InvoiceTable invoices={rows} />
          <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
            <p className="text-[11px] text-slate-600">
              Showing{' '}
              <span className="text-slate-400">
                {(safePage - 1) * PAGE_SIZE + 1}–{(safePage - 1) * PAGE_SIZE + rows.length}
              </span>{' '}
              of <span className="text-slate-400">{filtered.length}</span>
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setPage(Math.max(1, safePage - 1))}
                disabled={safePage <= 1}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Previous
              </Button>
              <span className="tabular px-2 text-[11px] text-slate-500">
                {safePage} / {totalPages}
              </span>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setPage(Math.min(totalPages, safePage + 1))}
                disabled={safePage >= totalPages}
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
