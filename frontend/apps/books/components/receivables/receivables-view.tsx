'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { CheckCircle2, FileText, Plus, RefreshCw } from 'lucide-react';
import { PageHeader } from '@/components/ui/page-header';
import { Button, buttonStyles } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton, TableSkeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/error-state';
import { ReceivablesSummary } from './receivables-summary';
import { ReceivablesAging } from './receivables-aging';
import { CustomerExposure } from './customer-exposure';
import { ReceivablesTable } from './receivables-table';
import { useInvoices } from '@/lib/invoices-context';
import {
  buildAgingBuckets,
  buildCustomerSummaries,
  receivablesByAge,
} from '@/lib/analytics';
import { daysSince, formatDateTime, grandTotal } from '@/lib/format';

export function ReceivablesView() {
  const { invoices, loading, refreshing, error, lastUpdated, refresh } = useInvoices();

  const receivables = useMemo(() => receivablesByAge(invoices), [invoices]);
  const buckets = useMemo(() => buildAgingBuckets(invoices), [invoices]);
  const customers = useMemo(
    () =>
      buildCustomerSummaries(invoices)
        .filter((customer) => customer.outstanding > 0)
        .sort((a, b) => b.outstanding - a.outstanding),
    [invoices]
  );

  const total = receivables.reduce((sum, invoice) => sum + grandTotal(invoice), 0);
  const overdue = receivables.filter((invoice) => daysSince(invoice.created_at) > 30);
  const overdueAmount = overdue.reduce((sum, invoice) => sum + grandTotal(invoice), 0);
  const averageAge =
    receivables.length > 0
      ? Math.round(
          receivables.reduce((sum, invoice) => sum + daysSince(invoice.created_at), 0) /
            receivables.length
        )
      : 0;
  const customerCount = new Set(
    receivables.map((invoice) => invoice.customer_name.trim().toLowerCase())
  ).size;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Outstanding ledger"
        title="What the ledger is still owed."
        description={
          lastUpdated
            ? `Live receivable position from the Books API, last synced ${formatDateTime(lastUpdated)}.`
            : 'Live receivable position from the NASVEN Books API.'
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

      {loading ? (
        <ReceivablesSkeleton />
      ) : invoices.length === 0 ? (
        <div className="surface rounded-2xl">
          <EmptyState
            icon={FileText}
            title="No invoices in the ledger yet"
            description="Receivables are derived from issued invoices. Create the first GST invoice to begin tracking outstanding balances."
            action={
              <Link href="/invoices/new" className={buttonStyles({ variant: 'primary', size: 'md' })}>
                <Plus className="h-4 w-4" />
                Create first invoice
              </Link>
            }
          />
        </div>
      ) : receivables.length === 0 ? (
        <div className="surface rounded-2xl">
          <EmptyState
            icon={CheckCircle2}
            title="Nothing outstanding"
            description="The receivable vault is clear. Every issued invoice has been settled, or no invoice is currently issued."
            action={
              <Link href="/invoices" className={buttonStyles({ variant: 'secondary', size: 'md' })}>
                View invoice register
              </Link>
            }
          />
        </div>
      ) : (
        <>
          <ReceivablesSummary
            total={total}
            count={receivables.length}
            overdueAmount={overdueAmount}
            overdueCount={overdue.length}
            averageAge={averageAge}
            customerCount={customerCount}
            oldest={receivables[0] ?? null}
          />

          <div className="grid gap-4 lg:grid-cols-2">
            <ReceivablesAging buckets={buckets} total={total} />
            <CustomerExposure customers={customers} total={total} />
          </div>

          <ReceivablesTable invoices={receivables} />
        </>
      )}
    </div>
  );
}

function ReceivablesSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-64 w-full rounded-2xl" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-80 w-full rounded-2xl" />
        <Skeleton className="h-80 w-full rounded-2xl" />
      </div>
      <TableSkeleton rows={6} />
    </div>
  );
}
