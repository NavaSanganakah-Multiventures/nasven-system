import { ReceiptText } from 'lucide-react';
import { formatINR, formatNumber } from '@/lib/format';

export function RegisterSummary({
  count,
  taxable,
  tax,
  outstanding,
  settled,
}: {
  count: number;
  taxable: number;
  tax: number;
  outstanding: number;
  settled: number;
}) {
  return (
    <div className="surface grid grid-cols-2 divide-x divide-white/[0.05] overflow-hidden rounded-2xl sm:grid-cols-5">
      <Cell
        label="Matching records"
        value={formatNumber(count)}
        caption="After filters"
        icon
      />
      <Cell label="Net taxable" value={formatINR(taxable)} caption="Before GST" />
      <Cell label="GST" value={formatINR(tax)} caption="18% accrued" tone="text-issued" />
      <Cell label="Open balance" value={formatINR(outstanding)} caption="Issued, unpaid" tone="text-due" />
      <Cell
        label="Settled"
        value={formatINR(settled)}
        caption="PAID invoices"
        tone="text-paid"
        className="col-span-2 sm:col-span-1"
      />
    </div>
  );
}

function Cell({
  label,
  value,
  caption,
  tone = 'text-slate-100',
  icon = false,
  className = '',
}: {
  label: string;
  value: string;
  caption: string;
  tone?: string;
  icon?: boolean;
  className?: string;
}) {
  return (
    <div className={`px-4 py-3 ${className}`}>
      <p className="flex items-center gap-1 text-[8px] font-semibold uppercase tracking-[0.14em] text-slate-600">
        {icon ? <ReceiptText className="h-2.5 w-2.5" /> : null}
        {label}
      </p>
      <p className={`tabular mt-1 truncate text-[13px] font-semibold ${tone}`}>{value}</p>
      <p className="mt-0.5 truncate text-[9px] text-slate-700">{caption}</p>
    </div>
  );
}
