'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronLeft, ChevronRight, Download, FileText, Plus, RefreshCw, SearchX } from 'lucide-react';
import { PageHeader } from '@/components/ui/page-header';
import { Button, buttonStyles } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { TableSkeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/error-state';
import {
  InvoiceFilters,
  type InvoiceStatusFilter,
  type TableDensity,
} from './invoice-filters';
import { InvoiceTable } from './invoice-table';
import { RegisterSummary } from './register-summary';
import type { InvoiceSort } from '@/lib/analytics';
import { isBilled, filterAndSortInvoices } from '@/lib/analytics';
import { useInvoices } from '@/lib/invoices-context';
import { downloadCsv, formatDateTime, grandTotal, toNumber } from '@/lib/format';
import { STATUS_OPTIONS } from '@/lib/constants';
import { useToast } from '@/components/toast';

export function InvoicesView({
  initialQuery = '',
  initialStatus = 'ALL',
}: {
  initialQuery?: string;
  initialStatus?: InvoiceStatusFilter;
}) {
  const router = useRouter();
  const { invoices, loading, refreshing, error, refresh, lastUpdated } = useInvoices();
  const { toast } = useToast();
  const [query, setQuery] = useState(initialQuery);
  const [status, setStatus] = useState<InvoiceStatusFilter>(initialStatus);
  const [sourceModule, setSourceModule] = useState<string>('ALL');
  const [sort, setSort] = useState<InvoiceSort>('newest');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);
  const [density, setDensity] = useState<TableDensity>('comfortable');

  const filtered = useMemo(
    () => filterAndSortInvoices(invoices, query, status, sort, sourceModule),
    [invoices, query, status, sort, sourceModule]
  );
  const queryScope = useMemo(
    () => filterAndSortInvoices(invoices, query, 'ALL', 'newest', sourceModule),
    [invoices, query, sourceModule]
  );
  const counts = useMemo(() => {
    const base: Record<InvoiceStatusFilter, number> = {
      ALL: queryScope.length,
      DRAFT: 0,
      ISSUED: 0,
      PARTIALLY_PAID: 0,
      PAID: 0,
      CANCELLED: 0,
    };
    for (const invoice of queryScope) base[invoice.status] += 1;
    return base;
  }, [queryScope]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const rows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const billedRows = filtered.filter(isBilled);
  const taxable = billedRows.reduce((sum, invoice) => sum + toNumber(invoice.total_amount), 0);
  const tax = billedRows.reduce((sum, invoice) => sum + toNumber(invoice.tax_amount), 0);
  const outstanding = filtered
    .filter((invoice) => invoice.status === 'ISSUED' || invoice.status === 'PARTIALLY_PAID')
    .reduce((sum, invoice) => sum + (grandTotal(invoice) - toNumber(invoice.paid_amount || 0)), 0);
  const settled = filtered
    .reduce((sum, invoice) => sum + toNumber(invoice.paid_amount || (invoice.status === 'PAID' ? grandTotal(invoice) : 0)), 0);

  function clearFilters() {
    setQuery('');
    setStatus('ALL');
    setSourceModule('ALL');
    setSort('newest');
    setPage(1);
    router.replace('/invoices');
  }

  function updateQuery(value: string) {
    setQuery(value);
    setPage(1);
  }

  function updateStatus(value: InvoiceStatusFilter) {
    setStatus(value);
    setPage(1);
  }

  function exportCsv() {
    if (filtered.length === 0) return;
    downloadCsv(`nasven-books-invoices-${new Date().toISOString().slice(0, 10)}.csv`, [
      ['Invoice Number', 'Customer', 'Invoice Date', 'Status', 'Taxable Amount', 'GST Amount', 'Grand Total'],
      ...filtered.map((invoice) => [
        invoice.invoice_number,
        invoice.customer_name,
        invoice.created_at,
        invoice.status,
        toNumber(invoice.total_amount).toFixed(2),
        toNumber(invoice.tax_amount).toFixed(2),
        grandTotal(invoice).toFixed(2),
      ]),
    ]);
    toast({
      title: 'Invoice register exported',
      description: `${filtered.length} live ${filtered.length === 1 ? 'record' : 'records'} written to CSV.`,
      tone: 'success',
    });
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="GST invoice register"
        title="Every invoice, in order."
        description={
          lastUpdated
            ? `Live register, last synced ${formatDateTime(lastUpdated)}. Search, filter and inspect records held by the Books API.`
            : 'Search, filter and inspect the live records held by the Books API.'
        }
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => void refresh()} loading={refreshing}>
              <RefreshCw className="h-3.5 w-3.5" />
              Sync
            </Button>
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
        onQueryChange={updateQuery}
        status={status}
        onStatusChange={updateStatus}
        sort={sort}
        onSortChange={(value) => {
          setSort(value);
          setPage(1);
        }}
        counts={counts}
        pageSize={pageSize}
        onPageSizeChange={(value) => {
          setPageSize(value);
          setPage(1);
        }}
        density={density}
        onDensityChange={setDensity}
        sourceModule={sourceModule}
        onSourceModuleChange={(value) => {
          setSourceModule(value);
          setPage(1);
        }}
      />

      <RegisterSummary
        count={filtered.length}
        taxable={taxable}
        tax={tax}
        outstanding={outstanding}
        settled={settled}
      />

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
          <InvoiceTable invoices={rows} density={density} />
          <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
            <p className="text-[10px] text-slate-600">
              Showing{' '}
              <span className="text-slate-400">
                {(safePage - 1) * pageSize + 1}–{(safePage - 1) * pageSize + rows.length}
              </span>{' '}
              of <span className="text-slate-400">{filtered.length}</span> · totals exclude draft and
              cancelled records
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
