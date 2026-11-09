'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { BadgeCheck, FileText, Hourglass, Plus, RefreshCw, Search, SearchX, Users } from 'lucide-react';
import { PageHeader } from '@/components/ui/page-header';
import { Button, buttonStyles } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { SummaryTile } from '@/components/ui/summary-tile';
import { TableSkeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/error-state';
import { CustomerTable } from './customer-table';
import { CustomerProfile } from './customer-profile';
import { useInvoices } from '@/lib/invoices-context';
import { buildCustomerSummaries } from '@/lib/analytics';
import { formatDateTime, formatINR, formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import { booksApi } from '@/lib/api';
import type { CustomerLedgerItem } from '@/lib/types';

type CustomerSort = 'billed' | 'outstanding' | 'name' | 'recent';

const sortOptions: Array<{ value: CustomerSort; label: string }> = [
  { value: 'billed', label: 'Billed: high to low' },
  { value: 'outstanding', label: 'Open balance: high to low' },
  { value: 'name', label: 'Customer A–Z' },
  { value: 'recent', label: 'Most recent invoice' },
];

export function CustomersView() {
  const { invoices, loading, refreshing, error, lastUpdated, refresh } = useInvoices();
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<CustomerSort>('billed');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [unifiedCustomers, setUnifiedCustomers] = useState<CustomerLedgerItem[]>([]);

  useEffect(() => {
    booksApi
      .getCustomers()
      .then((res) => {
        if (res?.customers) setUnifiedCustomers(res.customers);
      })
      .catch(() => {});
  }, [lastUpdated]);

  const customers = useMemo(
    () => buildCustomerSummaries(invoices, unifiedCustomers),
    [invoices, unifiedCustomers]
  );
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const rows = customers.filter(
      (customer) => !needle || customer.name.toLowerCase().includes(needle)
    );
    return [...rows].sort((a, b) => {
      if (sort === 'name') return a.name.localeCompare(b.name);
      if (sort === 'outstanding') return b.outstanding - a.outstanding;
      if (sort === 'recent') {
        return new Date(b.lastInvoiceAt).getTime() - new Date(a.lastInvoiceAt).getTime();
      }
      return b.billed - a.billed;
    });
  }, [customers, query, sort]);

  const selected = filtered.find((customer) => customer.key === selectedKey) ?? filtered[0] ?? null;
  const selectedInvoices = selected
    ? invoices
        .filter((invoice) => invoice.customer_name.trim().toLowerCase() === selected.key)
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    : [];

  const openCustomers = customers.filter((customer) => customer.outstanding > 0);
  const billed = customers.reduce((sum, customer) => sum + customer.billed, 0);
  const paid = customers.reduce((sum, customer) => sum + customer.paid, 0);
  const open = customers.reduce((sum, customer) => sum + customer.outstanding, 0);
  const average = customers.length > 0 ? billed / customers.length : 0;

  function clearSearch() {
    setQuery('');
    setSelectedKey(null);
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Customer directory"
        title="Every account, one ledger."
        description={
          lastUpdated
            ? `Derived from live invoice records, last synced ${formatDateTime(lastUpdated)}.`
            : 'Derived from the live invoice records held by the Books API.'
        }
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => void refresh()} loading={refreshing}>
              <RefreshCw className="h-3.5 w-3.5" />
              Sync
            </Button>
            <Link href="/invoices/new" className={buttonStyles({ variant: 'primary', size: 'md' })}>
              <Plus className="h-4 w-4" />
              New invoice
            </Link>
          </>
        }
      />

      {error ? <ErrorState message={error} onRetry={() => void refresh()} /> : null}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryTile
          icon={Users}
          label="Customers"
          value={formatNumber(customers.length)}
          caption={`${openCustomers.length} with an open balance`}
        />
        <SummaryTile
          icon={BadgeCheck}
          label="Lifetime billed"
          value={formatINR(billed)}
          caption={`${formatINR(paid)} collected`}
          tone="paid"
        />
        <SummaryTile
          icon={Hourglass}
          label="Open receivables"
          value={formatINR(open)}
          caption="Across the customer directory"
          tone="due"
        />
        <SummaryTile
          icon={FileText}
          label="Average customer"
          value={formatINR(average)}
          caption="Lifetime billed per account"
          tone="issued"
        />
      </div>

      {loading ? (
        <TableSkeleton rows={8} />
      ) : invoices.length === 0 ? (
        <div className="surface rounded-2xl">
          <EmptyState
            icon={Users}
            title="No customer records yet"
            description="The customer directory is derived from invoices. Create the first GST invoice to register an account."
            action={
              <Link href="/invoices/new" className={buttonStyles({ variant: 'primary', size: 'md' })}>
                <Plus className="h-4 w-4" />
                Create first invoice
              </Link>
            }
          />
        </div>
      ) : (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px] xl:items-start">
          <div className="min-w-0 space-y-3">
            <div className="surface flex flex-col gap-3 rounded-2xl p-3 sm:flex-row sm:items-center">
              <label className="relative block w-full sm:max-w-xs">
                <span className="sr-only">Search customers</span>
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-600" />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search customers…"
                  className="h-9 w-full rounded-lg border border-white/[0.08] bg-ink-950/50 pl-9 pr-3 text-xs text-slate-200 placeholder:text-slate-600 transition-colors focus:border-brass-400/40 focus:outline-none focus:ring-2 focus:ring-brass-400/10"
                />
              </label>
              <div className="flex items-center gap-2 sm:ml-auto">
                <span className="hidden text-[10px] uppercase tracking-[0.12em] text-slate-600 sm:inline">
                  Sort
                </span>
                <select
                  value={sort}
                  onChange={(event) => setSort(event.target.value as CustomerSort)}
                  className="h-9 w-full rounded-lg border border-white/[0.08] bg-ink-950/50 px-3 text-xs text-slate-300 focus:border-brass-400/40 focus:outline-none focus:ring-2 focus:ring-brass-400/10 sm:w-auto"
                  aria-label="Sort customers"
                >
                  {sortOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-[10px] text-slate-600">
              <span>
                <span className="font-medium text-slate-300">{filtered.length}</span> matching{' '}
                {filtered.length === 1 ? 'account' : 'accounts'}
              </span>
              <span className="text-slate-800">·</span>
              <span>
                Open{' '}
                <span className="tabular font-medium text-due/80">
                  {formatINR(filtered.reduce((sum, customer) => sum + customer.outstanding, 0))}
                </span>
              </span>
              <span className={cn('hidden sm:inline text-slate-800')}>·</span>
              <span className="hidden sm:inline">Select an account to inspect its profile</span>
            </div>

            {filtered.length === 0 ? (
              <div className="surface rounded-2xl">
                <EmptyState
                  icon={SearchX}
                  title="No matching customers"
                  description="No account matches this search. Clear it to restore the full directory."
                  action={
                    <Button variant="secondary" size="md" onClick={clearSearch}>
                      Clear search
                    </Button>
                  }
                />
              </div>
            ) : (
              <CustomerTable
                customers={filtered}
                selectedKey={selected?.key ?? null}
                onSelect={(key) => setSelectedKey(key)}
              />
            )}
          </div>

          <CustomerProfile customer={selected} invoices={selectedInvoices} />
        </div>
      )}
    </div>
  );
}
