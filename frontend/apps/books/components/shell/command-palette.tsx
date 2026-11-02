'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Command, FileText, Plus, Search, Users } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { ALL_NAV_ITEMS } from '@/components/nav-config';
import { useInvoices } from '@/lib/invoices-context';
import { buildCustomerSummaries } from '@/lib/analytics';
import { formatINR, grandTotal } from '@/lib/format';
import { cn } from '@/lib/utils';

interface PaletteItem {
  id: string;
  label: string;
  description: string;
  href: string;
  group: string;
  icon: LucideIcon;
  meta?: string;
}

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const { invoices } = useInvoices();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  const items = useMemo<PaletteItem[]>(() => {
    const needle = query.trim().toLowerCase();
    const matches = (value: string) => !needle || value.toLowerCase().includes(needle);

    const navigation = ALL_NAV_ITEMS.filter(
      (item) => matches(item.label) || matches(item.caption) || matches(item.href)
    ).map((item) => ({
      id: `nav-${item.href}`,
      label: item.label,
      description: item.caption,
      href: item.href,
      group: 'Navigate',
      icon: item.icon,
    }));

    const actions: PaletteItem[] = [
      {
        id: 'action-new-invoice',
        label: 'Create new invoice',
        description: 'Open the GST invoice composer',
        href: '/invoices/new',
        group: 'Actions',
        icon: Plus,
      },
    ].filter((item) => matches(item.label));

    const invoiceItems = invoices
      .filter(
        (invoice) =>
          matches(invoice.invoice_number) ||
          matches(invoice.customer_name) ||
          matches(invoice.status)
      )
      .slice(0, 6)
      .map((invoice) => ({
        id: `invoice-${invoice.id}`,
        label: invoice.invoice_number,
        description: invoice.customer_name,
        href: `/invoices/${invoice.id}`,
        group: 'Invoices',
        icon: FileText,
        meta: formatINR(grandTotal(invoice)),
      }));

    const customers = buildCustomerSummaries(invoices)
      .filter((customer) => matches(customer.name))
      .slice(0, 5)
      .map((customer) => ({
        id: `customer-${customer.key}`,
        label: customer.name,
        description: `${customer.invoiceCount} ${customer.invoiceCount === 1 ? 'invoice' : 'invoices'} in the ledger`,
        href: `/invoices?q=${encodeURIComponent(customer.name)}`,
        group: 'Customers',
        icon: Users,
        meta: formatINR(customer.billed),
      }));

    return [...actions, ...navigation, ...invoiceItems, ...customers];
  }, [invoices, query]);

  if (!open) return null;

  const activeIndex = Math.min(active, Math.max(0, items.length - 1));

  function go(item: PaletteItem) {
    onClose();
    setQuery('');
    setActive(0);
    router.push(item.href);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive(Math.min(items.length - 1, activeIndex + 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive(Math.max(0, activeIndex - 1));
    } else if (event.key === 'Enter' && items[activeIndex]) {
      event.preventDefault();
      go(items[activeIndex]);
    }
  }

  let lastGroup = '';

  return (
    <div
      className="fixed inset-0 z-[80] flex items-start justify-center bg-ink-950/80 px-4 pb-8 pt-[10vh] backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Search and command menu"
    >
      <button
        type="button"
        className="absolute inset-0 cursor-default"
        onClick={onClose}
        aria-label="Close command menu"
      />
      <div className="animate-scale relative w-full max-w-xl overflow-hidden rounded-2xl border border-white/[0.09] bg-ink-900/95 shadow-[0_40px_120px_-30px_rgba(0,0,0,0.9)]">
        <div className="flex items-center gap-3 border-b border-white/[0.07] px-4">
          <Search className="h-4 w-4 shrink-0 text-slate-600" />
          <input
            autoFocus
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
            placeholder="Search invoices, customers or jump to a page…"
            className="h-14 w-full bg-transparent text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none"
          />
          <kbd className="hidden rounded border border-white/10 bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] text-slate-500 sm:block">
            ESC
          </kbd>
        </div>

        <div className="max-h-[58vh] overflow-y-auto p-2 scrollbar-thin">
          {items.length === 0 ? (
            <div className="px-4 py-12 text-center">
              <p className="text-sm font-medium text-slate-300">No matches found</p>
              <p className="mt-1 text-xs text-slate-600">
                Try an invoice number, customer name or module.
              </p>
            </div>
          ) : (
            items.map((item, index) => {
              const Icon = item.icon;
              const showGroup = item.group !== lastGroup;
              lastGroup = item.group;
              return (
                <div key={item.id}>
                  {showGroup ? (
                    <p className="px-3 pb-1 pt-3 text-[9px] font-semibold uppercase tracking-[0.2em] text-slate-600">
                      {item.group}
                    </p>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => go(item)}
                    onMouseEnter={() => setActive(index)}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors',
                      index === activeIndex
                        ? 'bg-brass-400/[0.12] text-slate-100'
                        : 'text-slate-400 hover:bg-white/[0.04]'
                    )}
                  >
                    <span
                      className={cn(
                        'grid h-8 w-8 shrink-0 place-items-center rounded-lg border',
                        index === activeIndex
                          ? 'border-brass-400/25 bg-brass-400/10 text-brass-300'
                          : 'border-white/[0.06] bg-white/[0.02] text-slate-600'
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-medium">{item.label}</span>
                      <span className="block truncate text-[10px] text-slate-600">
                        {item.description}
                      </span>
                    </span>
                    {item.meta ? (
                      <span className="tabular shrink-0 text-[10px] text-slate-500">{item.meta}</span>
                    ) : null}
                    <ArrowRight
                      className={cn(
                        'h-3.5 w-3.5 shrink-0',
                        index === activeIndex ? 'text-brass-300' : 'text-slate-700'
                      )}
                    />
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-white/[0.07] px-4 py-2.5 text-[10px] text-slate-600">
          <span className="flex items-center gap-1.5">
            <Command className="h-3 w-3" /> Navigate with arrows
          </span>
          <span>Enter to open · Esc to close</span>
        </div>
      </div>
    </div>
  );
}
