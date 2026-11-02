import type { LucideIcon } from 'lucide-react';

export function SettingRow({
  label,
  value,
  mono = false,
  multiline = false,
  breakAll = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
  multiline?: boolean;
  breakAll?: boolean;
}) {
  return (
    <div className={multiline ? 'space-y-1' : 'flex items-start justify-between gap-4'}>
      <dt className="shrink-0 text-slate-600">{label}</dt>
      <dd
        className={[
          'min-w-0 text-right text-slate-300',
          mono ? 'font-mono text-[10px]' : '',
          multiline ? 'text-left leading-relaxed' : 'truncate',
          breakAll ? 'break-all' : '',
        ].join(' ')}
        title={value}
      >
        {value}
      </dd>
    </div>
  );
}

export function PolicyItem({
  icon: Icon,
  title,
  description,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-white/[0.06] bg-white/[0.025] text-brass-300/80">
        <Icon className="h-3.5 w-3.5" />
      </span>
      <div>
        <p className="text-xs font-medium text-slate-200">{title}</p>
        <p className="mt-0.5 text-[10px] leading-relaxed text-slate-600">{description}</p>
      </div>
    </div>
  );
}
