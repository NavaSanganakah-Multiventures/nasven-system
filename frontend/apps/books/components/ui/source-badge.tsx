import { cn } from '@/lib/utils';
import { Layers, GraduationCap, Sparkles, Flame, CreditCard, FileText } from 'lucide-react';

export function SourceBadge({
  source,
  className,
}: {
  source?: string | null;
  className?: string;
}) {
  const s = (source || 'MANUAL').toUpperCase();

  if (s === 'CRM') {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1 rounded-full border border-purple-500/30 bg-purple-500/10 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.08em] text-purple-300',
          className
        )}
      >
        <Layers className="h-2.5 w-2.5 text-purple-400" />
        CRM Deal
      </span>
    );
  }

  if (s === 'LMS') {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.08em] text-amber-300',
          className
        )}
      >
        <GraduationCap className="h-2.5 w-2.5 text-amber-400" />
        LMS Course
      </span>
    );
  }

  if (s === 'SUBSCRIPTIONS') {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.08em] text-emerald-300',
          className
        )}
      >
        <CreditCard className="h-2.5 w-2.5 text-emerald-400" />
        Subscription
      </span>
    );
  }

  if (s === 'ASTROLOGY') {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1 rounded-full border border-violet-500/30 bg-violet-500/10 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.08em] text-violet-300',
          className
        )}
      >
        <Sparkles className="h-2.5 w-2.5 text-violet-400" />
        Astrology
      </span>
    );
  }

  if (s === 'YAGYA') {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1 rounded-full border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.08em] text-rose-300',
          className
        )}
      >
        <Flame className="h-2.5 w-2.5 text-rose-400" />
        Yagya Ashram
      </span>
    );
  }

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[9px] font-medium uppercase tracking-[0.08em] text-slate-400',
        className
      )}
    >
      <FileText className="h-2.5 w-2.5 text-slate-500" />
      Direct
    </span>
  );
}

