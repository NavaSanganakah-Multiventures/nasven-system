import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Card } from './card';
import { cn } from '@/lib/utils';

const tones = {
  brass: 'border-brass-400/20 bg-brass-400/10 text-brass-300',
  paid: 'border-paid/20 bg-paid/10 text-paid',
  due: 'border-due/20 bg-due/10 text-due',
  issued: 'border-issued/20 bg-issued/10 text-issued',
  danger: 'border-danger/20 bg-danger/10 text-danger',
  neutral: 'border-white/[0.08] bg-white/[0.03] text-slate-400',
} as const;

export type SummaryTone = keyof typeof tones;

export function SummaryTile({
  icon: Icon,
  label,
  value,
  caption,
  tone = 'brass',
}: {
  icon: LucideIcon;
  label: string;
  value: ReactNode;
  caption?: ReactNode;
  tone?: SummaryTone;
}) {
  return (
    <Card className="surface-hover p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-slate-600">
            {label}
          </p>
          <p className="tabular mt-1.5 truncate text-lg font-semibold tracking-tight text-slate-50">
            {value}
          </p>
          {caption ? (
            <p className="mt-0.5 truncate text-[10px] text-slate-600">{caption}</p>
          ) : null}
        </div>
        <span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-lg border', tones[tone])}>
          <Icon className="h-3.5 w-3.5" />
        </span>
      </div>
    </Card>
  );
}
