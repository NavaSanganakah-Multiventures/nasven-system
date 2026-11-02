'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { BadgeCheck, Download, Hourglass, Landmark, Plus, RefreshCw, ReceiptText } from 'lucide-react';
import { PageHeader } from '@/components/ui/page-header';
import { Button, buttonStyles } from '@/components/ui/button';
import { PeriodSelector } from '@/components/ui/period-selector';
import { SummaryTile } from '@/components/ui/summary-tile';
import { MetricSkeleton, Skeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/error-state';
import { GstTable } from './gst-table';
import { StatusComposition } from './status-composition';
import { CustomerReport } from './customer-report';
import { AgingPanel } from '@/components/dashboard/aging-panel';
import { useInvoices } from '@/lib/invoices-context';
import { buildAgingBuckets, buildCustomerSummaries, computeMetrics } from '@/lib/analytics';
import {
  PERIOD_OPTIONS,
  buildGstRows,
  buildPeriodSeries,
  filterByPeriod,
  sumGstRows,
  type PeriodKey,
} from '@/lib/reporting';
import { downloadCsv, formatDateTime, formatINR, formatNumber } from '@/lib/format';
import { useToast } from '@/components/toast';

export function ReportsView() {
  const { invoices, loading, refreshing, error, lastUpdated, refresh } = useInvoices();
  const { toast } = useToast();
  const [period, setPeriod] = useState<PeriodKey>('6m');

  const periodInvoices = useMemo(() => filterByPeriod(invoices, period), [invoices, period]);
  const metrics = useMemo(() => computeMetrics(periodInvoices), [periodInvoices]);
  const series = useMemo(() => buildPeriodSeries(periodInvoices, period), [periodInvoices, period]);
  const gstRows = useMemo(
    () => buildGstRows(periodInvoices, series.length),
    [periodInvoices, series.length]
  );
  const gstTotals = useMemo(() => sumGstRows(gstRows), [gstRows]);
  const customers = useMemo(() => buildCustomerSummaries(periodInvoices), [periodInvoices]);
  const aging = useMemo(() => buildAgingBuckets(invoices), [invoices]);
  const periodLabel =
    PERIOD_OPTIONS.find((option) => option.value === period)?.caption ?? 'Selected period';

  function exportGst() {
    downloadCsv(`nasven-books-gst-${period}-${new Date().toISOString().slice(0, 10)}.csv`, [
      ['Period', 'Invoices', 'Taxable Amount', 'GST Amount', 'Gross Amount'],
      ...gstRows.map((row) => [
        row.label,
        row.count,
        row.taxable.toFixed(2),
        row.tax.toFixed(2),
        row.gross.toFixed(2),
      ]),
      ['Total', gstTotals.count, gstTotals.taxable.toFixed(2), gstTotals.tax.toFixed(2), gstTotals.gross.toFixed(2)],
    ]);
    toast({
      title: 'GST report exported',
      description: `${gstRows.length} monthly rows written from live invoice data.`,
      tone: 'success',
    });
  }

  function exportCustomers() {
    downloadCsv(`nasven-books-customers-${period}-${new Date().toISOString().slice(0, 10)}.csv`, [
      ['Customer', 'Invoices', 'Billed', 'Collected', 'Open', 'GST'],
      ...customers.map((customer) => [
        customer.name,
        customer.invoiceCount,
        customer.billed.toFixed(2),
        customer.paid.toFixed(2),
        customer.outstanding.toFixed(2),
        customer.tax.toFixed(2),
      ]),
    ]);
    toast({
      title: 'Customer report exported',
      description: `${customers.length} live customer profiles written to CSV.`,
      tone: 'success',
    });
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Financial reports"
        title="The numbers, ready to file."
        description={
          lastUpdated
            ? `GST and ledger reporting from live invoices, last synced ${formatDateTime(lastUpdated)}.`
            : 'GST and ledger reporting derived from live invoice data.'
        }
        actions={
          <>
            <PeriodSelector value={period} onChange={setPeriod} />
            <Button variant="secondary" size="sm" onClick={exportGst} disabled={gstTotals.count === 0}>
              <Download className="h-3.5 w-3.5" />
              Export GST
            </Button>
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
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <MetricSkeleton />
            <MetricSkeleton />
            <MetricSkeleton />
            <MetricSkeleton />
          </div>
          <Skeleton className="h-80 w-full rounded-2xl" />
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <SummaryTile
              icon={ReceiptText}
              label={`Billed · ${periodLabel}`}
              value={formatINR(metrics.billed)}
              caption={`${formatNumber(metrics.billedCount)} issued or paid`}
            />
            <SummaryTile
              icon={BadgeCheck}
              label="Collected"
              value={formatINR(metrics.collected)}
              caption={`${formatNumber(metrics.paidCount)} settled invoices`}
              tone="paid"
            />
            <SummaryTile
              icon={Landmark}
              label="GST accrued"
              value={formatINR(gstTotals.tax)}
              caption={`On ${formatINR(gstTotals.taxable)} taxable value`}
              tone="issued"
            />
            <SummaryTile
              icon={Hourglass}
              label="Open balance"
              value={formatINR(metrics.outstanding)}
              caption={`${formatNumber(metrics.outstandingCount)} issued, unpaid`}
              tone="due"
            />
          </div>

          <div className="grid gap-4 xl:grid-cols-[1.35fr_0.85fr]">
            <GstTable rows={gstRows} periodLabel={periodLabel} />
            <StatusComposition invoices={periodInvoices} />
          </div>

          <div className="grid gap-4 xl:grid-cols-[1.35fr_0.85fr]">
            <CustomerReport customers={customers} />
            <AgingPanel buckets={aging} />
          </div>

          <div className="flex flex-col gap-2 border-t border-white/[0.06] pt-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[10px] leading-relaxed text-slate-600">
              GST is computed by the Books API at 18% against each invoice. Reports filter by invoice
              date; open ageing reflects the current all-time receivable position.
            </p>
            <Button
              variant="ghost"
              size="sm"
              onClick={exportCustomers}
              disabled={customers.length === 0}
            >
              <Download className="h-3 w-3" />
              Export customer report
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
