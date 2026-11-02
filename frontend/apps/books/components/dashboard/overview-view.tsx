'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Plus, RefreshCw } from 'lucide-react';
import { PageHeader } from '@/components/ui/page-header';
import { Button, buttonStyles } from '@/components/ui/button';
import { PeriodSelector } from '@/components/ui/period-selector';
import { MetricSkeleton, Skeleton, TableSkeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/error-state';
import { useInvoices } from '@/lib/invoices-context';
import {
  buildAgingBuckets,
  buildCustomerSummaries,
  computeMetrics,
} from '@/lib/analytics';
import {
  PERIOD_OPTIONS,
  buildAttentionItems,
  buildGstRows,
  buildPeriodSeries,
  filterByPeriod,
  type PeriodKey,
} from '@/lib/reporting';
import { daysSince, formatDateTime } from '@/lib/format';
import { KpiGrid } from './kpi-grid';
import { RevenueChart } from './revenue-chart';
import { CashPosition } from './cash-position';
import { AgingPanel } from './aging-panel';
import { AttentionPanel } from './attention-panel';
import { RecentInvoices } from './recent-invoices';
import { TopCustomers } from './top-customers';
import { EmptyDashboard } from './empty-dashboard';

export function OverviewView() {
  const { invoices, loading, refreshing, error, lastUpdated, refresh } = useInvoices();
  const [period, setPeriod] = useState<PeriodKey>('6m');

  const periodInvoices = useMemo(() => filterByPeriod(invoices, period), [invoices, period]);
  const metrics = useMemo(() => computeMetrics(periodInvoices), [periodInvoices]);
  const allMetrics = useMemo(() => computeMetrics(invoices), [invoices]);
  const series = useMemo(() => buildPeriodSeries(periodInvoices, period), [periodInvoices, period]);
  const gstSpark = useMemo(
    () => buildGstRows(periodInvoices, series.length).map((row) => row.tax),
    [periodInvoices, series.length]
  );
  const openSpark = useMemo(
    () =>
      series.reduce<number[]>((running, point) => {
        const previous = running.length > 0 ? running[running.length - 1] : 0;
        running.push(previous + point.billed - point.collected);
        return running;
      }, []),
    [series]
  );
  const aging = useMemo(() => buildAgingBuckets(invoices), [invoices]);
  const customers = useMemo(() => buildCustomerSummaries(invoices), [invoices]);
  const attention = useMemo(() => buildAttentionItems(invoices), [invoices]);
  const overdueCount = useMemo(
    () =>
      invoices.filter(
        (invoice) => invoice.status === 'ISSUED' && daysSince(invoice.created_at) > 30
      ).length,
    [invoices]
  );
  const periodLabel =
    PERIOD_OPTIONS.find((option) => option.value === period)?.caption ?? 'Selected period';

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Finance command centre"
        title="The ledger at a glance."
        description={
          lastUpdated
            ? `Live position from the NASVEN Books API, last synced ${formatDateTime(lastUpdated)}.`
            : 'Live position from the NASVEN Books API.'
        }
        actions={
          <>
            <PeriodSelector value={period} onChange={setPeriod} />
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
          <KpiGrid
            metrics={metrics}
            series={series}
            gstSpark={gstSpark}
            openSpark={openSpark}
            periodLabel={periodLabel}
            overdueCount={overdueCount}
          />

          <div className="grid gap-4 xl:grid-cols-[1.5fr_0.9fr]">
            <RevenueChart series={series} periodLabel={periodLabel} />
            <CashPosition metrics={allMetrics} />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <AgingPanel buckets={aging} />
            <AttentionPanel items={attention} />
          </div>

          <div className="grid gap-4 xl:grid-cols-[1.5fr_0.9fr]">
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
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricSkeleton />
        <MetricSkeleton />
        <MetricSkeleton />
        <MetricSkeleton />
      </div>
      <div className="grid gap-4 xl:grid-cols-[1.5fr_0.9fr]">
        <Skeleton className="h-80 w-full rounded-2xl" />
        <Skeleton className="h-80 w-full rounded-2xl" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-64 w-full rounded-2xl" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
      <TableSkeleton rows={5} />
    </div>
  );
}
