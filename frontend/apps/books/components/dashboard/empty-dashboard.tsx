import Link from 'next/link';
import { ArrowRight, BadgeCheck, Landmark, LockKeyhole, Plus, ShieldCheck } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { buttonStyles } from '@/components/ui/button';
import { BrandMark } from '@/components/brand-mark';
import { ApiStatus } from '@/components/api-status';

const steps = [
  {
    number: '01',
    title: 'Create the first GST invoice',
    description: 'Record the customer, line items and status. The engine computes 18% GST automatically.',
  },
  {
    number: '02',
    title: 'Track the receivable',
    description: 'Issued invoices move into the receivables ledger until they are marked paid.',
  },
  {
    number: '03',
    title: 'Keep the audit trail intact',
    description: 'Nothing is physically erased. Deletions are soft and every record stays available for audit.',
  },
];

const policies = [
  { icon: Landmark, label: 'GST engine', value: '18% computed server-side' },
  { icon: ShieldCheck, label: 'Ledger safety', value: 'Soft-delete preservation' },
  { icon: LockKeyhole, label: 'Access', value: 'Organization-isolated records' },
];

export function EmptyDashboard() {
  return (
    <div className="grid gap-4 lg:grid-cols-[1.35fr_0.65fr]">
      <Card className="relative overflow-hidden p-6 sm:p-8">
        <div className="ledger-lines pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />
        <div
          className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-brass-500/10 blur-[70px]"
          aria-hidden="true"
        />
        <div className="relative">
          <div className="flex items-center gap-3">
            <BrandMark size={42} />
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.26em] text-brass-400/80">
                Ledger initialized
              </p>
              <p className="text-sm font-medium text-slate-300">NASVEN Books is connected</p>
            </div>
          </div>

          <h2 className="mt-7 max-w-xl font-display text-3xl leading-tight tracking-tight text-slate-50 sm:text-4xl">
            Your first invoice
            <span className="brass-text block">starts the record.</span>
          </h2>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-500">
            There are no invoice records in this organization yet. Create one to activate the
            dashboard, receivables ageing and customer concentration views.
          </p>

          <div className="mt-7 space-y-4">
            {steps.map((step) => (
              <div key={step.number} className="flex items-start gap-3">
                <span className="tabular mt-0.5 text-[10px] font-semibold tracking-[0.12em] text-brass-400/70">
                  {step.number}
                </span>
                <div>
                  <p className="text-xs font-medium text-slate-200">{step.title}</p>
                  <p className="mt-0.5 max-w-lg text-[11px] leading-relaxed text-slate-600">
                    {step.description}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link href="/invoices/new" className={buttonStyles({ variant: 'primary', size: 'md' })}>
              <Plus className="h-4 w-4" />
              Create first invoice
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link href="/receivables" className={buttonStyles({ variant: 'ghost', size: 'md' })}>
              View receivables
            </Link>
          </div>
        </div>
      </Card>

      <div className="flex flex-col gap-4">
        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-slate-100">Engine policy</h3>
            <BadgeCheck className="h-4 w-4 text-brass-400/70" />
          </div>
          <div className="mt-5 space-y-4">
            {policies.map((policy) => {
              const Icon = policy.icon;
              return (
                <div key={policy.label} className="flex items-start gap-3">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-white/[0.06] bg-white/[0.025] text-brass-300/80">
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.16em] text-slate-600">{policy.label}</p>
                    <p className="mt-0.5 text-xs text-slate-300">{policy.value}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="flex items-center justify-between gap-3 p-4">
          <div>
            <p className="text-[9px] uppercase tracking-[0.18em] text-slate-600">Gateway</p>
            <p className="mt-0.5 text-xs text-slate-400">api.nasven.com</p>
          </div>
          <ApiStatus compact />
        </Card>
      </div>
    </div>
  );
}
