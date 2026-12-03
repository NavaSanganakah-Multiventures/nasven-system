import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

type Tone = 'accent' | 'muted' | 'success' | 'danger' | 'info';

const tones: Record<Tone, string> = {
  accent: 'border-accent/30 bg-accent/10 text-accent',
  muted: 'border-line bg-surface-2 text-muted',
  success:
    'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  danger: 'border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400',
  info: 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300',
};

export function Badge({
  tone = 'muted',
  className,
  ...props
}: HTMLAttributes<HTMLSpanElement> & { tone?: Tone }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium',
        tones[tone],
        className
      )}
      {...props}
    />
  );
}
