'use client';

import { PERIOD_OPTIONS, type PeriodKey } from '@/lib/reporting';
import { cn } from '@/lib/utils';

export function PeriodSelector({
  value,
  onChange,
  className,
}: {
  value: PeriodKey;
  onChange: (value: PeriodKey) => void;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'inline-flex items-center gap-0.5 rounded-lg border border-white/[0.07] bg-white/[0.025] p-0.5',
        className
      )}
      role="group"
      aria-label="Reporting period"
    >
      {PERIOD_OPTIONS.map((option) => (
        <button
          key={option.value}
          type="button"
          title={option.caption}
          onClick={() => onChange(option.value)}
          aria-pressed={value === option.value}
          className={cn(
            'rounded-md px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] transition-colors',
            value === option.value
              ? 'bg-brass-400/[0.16] text-brass-200 shadow-[inset_0_0_0_1px_rgba(226,182,100,0.16)]'
              : 'text-slate-600 hover:bg-white/[0.04] hover:text-slate-300'
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
