import { statusMeta } from '@/lib/constants';
import { cn } from '@/lib/utils';

export function StatusBadge({
  status,
  className,
  showDot = true,
}: {
  status: string;
  className?: string;
  showDot?: boolean;
}) {
  const meta = statusMeta(status);
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em]',
        meta.badge,
        className
      )}
    >
      {showDot ? <span className={cn('h-1.5 w-1.5 rounded-full', meta.dot)} aria-hidden="true" /> : null}
      {meta.label}
    </span>
  );
}
