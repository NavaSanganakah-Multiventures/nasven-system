'use client';

import { Search } from 'lucide-react';
import type { InvoiceSort } from '@/lib/analytics';
import type { InvoiceStatus } from '@/lib/types';
import { STATUS_OPTIONS, statusMeta } from '@/lib/constants';
import { cn } from '@/lib/utils';

export type InvoiceStatusFilter = InvoiceStatus | 'ALL';

const sortOptions: Array<{ value: InvoiceSort; label: string }> = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'amount-desc', label: 'Amount: high to low' },
  { value: 'amount-asc', label: 'Amount: low to high' },
  { value: 'customer', label: 'Customer A–Z' },
];

export function InvoiceFilters({
  query,
  onQueryChange,
  status,
  onStatusChange,
  sort,
  onSortChange,
}: {
  query: string;
  onQueryChange: (value: string) => void;
  status: InvoiceStatusFilter;
  onStatusChange: (value: InvoiceStatusFilter) => void;
  sort: InvoiceSort;
  onSortChange: (value: InvoiceSort) => void;
}) {
  const filters: Array<{ value: InvoiceStatusFilter; label: string }> = [
    { value: 'ALL', label: 'All' },
    ...STATUS_OPTIONS.map((option) => ({ value: option, label: statusMeta(option).label })),
  ];

  return (
    <div className="surface rounded-2xl p-3.5 sm:p-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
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
                'shrink-0 rounded-md px-2.5 py-1.5 text-[10px] font-medium uppercase tracking-[0.1em] transition-colors',
                status === filter.value
                  ? 'bg-brass-400/[0.14] text-brass-200'
                  : 'text-slate-500 hover:bg-white/[0.04] hover:text-slate-300'
              )}
              aria-pressed={status === filter.value}
            >
              {filter.label}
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
    </div>
  );
}
