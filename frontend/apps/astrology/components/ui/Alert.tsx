import type { HTMLAttributes, ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';
import { cn } from '@/lib/cn';

type Tone = 'info' | 'success' | 'warning' | 'error';

const config: Record<Tone, { icon: typeof Info; className: string }> = {
  info: { icon: Info, className: 'border-sky-500/30 bg-sky-500/10 text-sky-800 dark:text-sky-200' },
  success: {
    icon: CheckCircle2,
    className: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200',
  },
  warning: {
    icon: AlertTriangle,
    className: 'border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-200',
  },
  error: { icon: XCircle, className: 'border-red-500/30 bg-red-500/10 text-red-800 dark:text-red-200' },
};

export function Alert({
  tone = 'info',
  title,
  children,
  className,
  ...props
}: HTMLAttributes<HTMLDivElement> & { tone?: Tone; title?: string; children?: ReactNode }) {
  const { icon: Icon, className: toneClass } = config[tone];
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      aria-live={tone === 'error' ? 'assertive' : 'polite'}
      className={cn('flex gap-3 rounded-xl border p-4 text-sm', toneClass, className)}
      {...props}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="space-y-1">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? <div className="text-xs leading-relaxed opacity-90">{children}</div> : null}
      </div>
    </div>
  );
}
