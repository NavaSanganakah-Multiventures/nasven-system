'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { Plus, RefreshCw } from 'lucide-react';
import { PageHeader } from '@/components/ui/page-header';
import { Button, buttonStyles } from '@/components/ui/button';
import { MetricSkeleton, Skeleton, TableSkeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/error-state';
import { useInvoices } from '@/lib/invoices-context';
import {
  buildAgingBuckets,
  buildCustomerSummaries,
  buildMonthlySeries,
  computeMetrics,
} from '@/lib/analytics';
import { formatDateTime } from '@/lib/format';
import { ReceivableHero } from '@/components/dashboard/receivable-hero';
import { KpiGrid } from '@/components/dashboard/kpi-grid';
import { RevenueChart } from '@/components/dashboard/revenue-chart';
import { AgingPanel } from '@/components/dashboard/aging-panel';
import { RecentInvoices } from '@/components/dashboard/recent-invoices';
import { TopCustomers } from '@/components/dashboard/top-customers';
import { EmptyDashboard } from '@/components/dashboard/empty-dashboard';

export default function OverviewPage() {
  const { invoices, loading, refreshing, error, lastUpdated, refresh } = useInvoices();
  const metrics = useMemo(() => computeMetrics(invoices), [invoices]);
  const series = useMemo(() => buildMonthlySeries(invoices), [invoices]);
  const aging = useMemo(() => buildAgingBuckets(invoices), [invoices]);
  const customers = useMemo(() => buildCustomerSummaries(invoices), [invoices]);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Financial command center"
        title="The ledger at a glance."
        description={
          lastUpdated
            ? `Live position from the NASVEN Books API, last synced ${formatDateTime(lastUpdated)}.`
            : 'Live position from the NASVEN Books API.'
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
        <DashboardSkeleton />
      ) : invoices.length === 0 ? (
        <EmptyDashboard />
      ) : (
        <>
          <ReceivableHero metrics={metrics} />
          <KpiGrid metrics={metrics} />
          <div className="grid gap-4 xl:grid-cols-[1.55fr_0.85fr]">
            <RevenueChart series={series} />
            <AgingPanel buckets={aging} />
          </div>
          <div className="grid gap-4 xl:grid-cols-[1.55fr_0.85fr]">
            <RecentInvoices invoices={invoices} />
            <TopCustomers customers={customers} />
          </div>
        </>
      )}
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-64 w-full rounded-2xl" />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricSkeleton />
        <MetricSkeleton />
        <MetricSkeleton />
        <MetricSkeleton />
      </div>
      <div className="grid gap-4 xl:grid-cols-[1.55fr_0.85fr]">
        <Skeleton className="h-80 w-full rounded-2xl" />
        <Skeleton className="h-80 w-full rounded-2xl" />
      </div>
      <TableSkeleton rows={4} />
    </div>
  );
}
