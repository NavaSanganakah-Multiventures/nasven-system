'use client';

import { AlignJustify, Rows3, Search } from 'lucide-react';
import type { InvoiceSort } from '@/lib/analytics';
import type { InvoiceStatus } from '@/lib/types';
import { STATUS_OPTIONS, statusMeta } from '@/lib/constants';
import { cn } from '@/lib/utils';

export type InvoiceStatusFilter = InvoiceStatus | 'ALL';
export type TableDensity = 'comfortable' | 'compact';

const sortOptions: Array<{ value: InvoiceSort; label: string }> = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'amount-desc', label: 'Amount: high to low' },
  { value: 'amount-asc', label: 'Amount: low to high' },
  { value: 'customer', label: 'Customer A–Z' },
];

const pageSizes = [12, 25, 50];

export function InvoiceFilters({
  query,
  onQueryChange,
  status,
  onStatusChange,
  sort,
  onSortChange,
  counts,
  pageSize,
  onPageSizeChange,
  density,
  onDensityChange,
  sourceModule = 'ALL',
  onSourceModuleChange,
}: {
  query: string;
  onQueryChange: (value: string) => void;
  status: InvoiceStatusFilter;
  onStatusChange: (value: InvoiceStatusFilter) => void;
  sort: InvoiceSort;
  onSortChange: (value: InvoiceSort) => void;
  counts: Record<InvoiceStatusFilter, number>;
  pageSize: number;
  onPageSizeChange: (value: number) => void;
  density: TableDensity;
  onDensityChange: (value: TableDensity) => void;
  sourceModule?: string;
  onSourceModuleChange?: (value: string) => void;
}) {
  const filters: Array<{ value: InvoiceStatusFilter; label: string }> = [
    { value: 'ALL', label: 'All' },
    ...STATUS_OPTIONS.map((option) => ({ value: option, label: statusMeta(option).label })),
  ];

  return (
    <div className="surface rounded-2xl">
      <div className="flex flex-col gap-3 p-3 lg:flex-row lg:items-center">
        <label className="relative block w-full lg:max-w-xs">
          <span className="sr-only">Search invoices by number or customer</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-600" />
          <input
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder="Search invoice or customer…"
            className="h-9 w-full rounded-lg border border-white/[0.08] bg-ink-950/50 pl-9 pr-3 text-xs text-slate-200 placeholder:text-slate-600 transition-colors focus:border-brass-400/40 focus:outline-none focus:ring-2 focus:ring-brass-400/10"
          />
        </label>

        <div className="scrollbar-thin flex gap-1 overflow-x-auto rounded-lg border border-white/[0.06] bg-ink-950/40 p-1">
          {filters.map((filter) => (
            <button
              key={filter.value}
              type="button"
              onClick={() => onStatusChange(filter.value)}
              className={cn(
                'flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[10px] font-medium uppercase tracking-[0.1em] transition-colors',
                status === filter.value
                  ? 'bg-brass-400/[0.14] text-brass-200'
                  : 'text-slate-500 hover:bg-white/[0.04] hover:text-slate-300'
              )}
              aria-pressed={status === filter.value}
            >
              {filter.label}
              <span
                className={cn(
                  'tabular rounded px-1 text-[8px]',
                  status === filter.value ? 'bg-brass-400/15 text-brass-200/80' : 'text-slate-700'
                )}
              >
                {counts[filter.value] ?? 0}
              </span>
            </button>
          ))}
        </div>

        <div className="lg:ml-auto">
          <label className="sr-only" htmlFor="invoice-sort">
            Sort invoices
          </label>
          <select
            id="invoice-sort"
            value={sort}
            onChange={(event) => onSortChange(event.target.value as InvoiceSort)}
            className="h-9 w-full rounded-lg border border-white/[0.08] bg-ink-950/50 px-3 text-xs text-slate-300 focus:border-brass-400/40 focus:outline-none focus:ring-2 focus:ring-brass-400/10 lg:w-auto"
          >
            {sortOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-white/[0.05] px-3 py-2">
        {onSourceModuleChange ? (
          <>
            <div className="flex items-center gap-1.5">
              <span className="text-[9px] uppercase tracking-[0.12em] text-slate-600">Source</span>
              <select
                value={sourceModule}
                onChange={(e) => onSourceModuleChange(e.target.value)}
                className="h-7 rounded-md border border-white/[0.06] bg-ink-950/40 px-2 text-[10px] text-slate-300 focus:border-brass-400/40 focus:outline-none"
              >
                <option value="ALL">All Sources</option>
                <option value="MANUAL">Direct / Manual</option>
                <option value="CRM">CRM Deals</option>
                <option value="LMS">LMS Courses</option>
                <option value="SUBSCRIPTIONS">Subscriptions</option>
                <option value="ASTROLOGY">Astrology</option>
                <option value="YAGYA">Yagya Ashram</option>
              </select>
            </div>
            <span className="h-4 w-px bg-white/[0.06]" aria-hidden="true" />
          </>
        ) : null}

        <div className="flex items-center gap-1.5">
          <span className="text-[9px] uppercase tracking-[0.12em] text-slate-600">Density</span>
          <div className="flex gap-0.5 rounded-md border border-white/[0.06] bg-ink-950/40 p-0.5">
            <button
              type="button"
              onClick={() => onDensityChange('comfortable')}
              aria-pressed={density === 'comfortable'}
              className={cn(
                'grid h-6 w-7 place-items-center rounded transition-colors',
                density === 'comfortable'
                  ? 'bg-white/[0.08] text-slate-200'
                  : 'text-slate-600 hover:text-slate-300'
              )}
              title="Comfortable rows"
            >
              <Rows3 className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => onDensityChange('compact')}
              aria-pressed={density === 'compact'}
              className={cn(
                'grid h-6 w-7 place-items-center rounded transition-colors',
                density === 'compact'
                  ? 'bg-white/[0.08] text-slate-200'
                  : 'text-slate-600 hover:text-slate-300'
              )}
              title="Compact rows"
            >
              <AlignJustify className="h-3 w-3" />
            </button>
          </div>
        </div>

        <span className="h-4 w-px bg-white/[0.06]" aria-hidden="true" />

        <label className="flex items-center gap-2 text-[9px] uppercase tracking-[0.12em] text-slate-600">
          Rows
          <select
            value={pageSize}
            onChange={(event) => onPageSizeChange(Number(event.target.value))}
            className="h-7 rounded-md border border-white/[0.06] bg-ink-950/40 px-1.5 text-[10px] text-slate-300 focus:border-brass-400/40 focus:outline-none"
            aria-label="Rows per page"
          >
            {pageSizes.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>

        <span className="ml-auto hidden text-[9px] text-slate-700 sm:block">
          Click any row to open the invoice record
        </span>
      </div>
    </div>
  );
}
