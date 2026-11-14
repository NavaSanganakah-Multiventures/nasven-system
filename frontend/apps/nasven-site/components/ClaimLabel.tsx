'use client';

import React from 'react';
import { CheckCircle2, FlaskConical, Map } from 'lucide-react';
import type { ClaimStatus } from './types';

/**
 * Rule 06 / Ranneeti report §4.1 — every public claim carries one of three labels.
 * LIVE    : shipped, in production today, and measurable.
 * BETA    : built and running, limited users or limited scope.
 * ROADMAP : planned. No code in production for this yet.
 */
export const CLAIM_MEANING: Record<ClaimStatus, string> = {
  LIVE: 'Shipped and running in production today — measurable.',
  BETA: 'Built and running with limited users or limited scope.',
  ROADMAP: 'Planned. Not in production yet.'
};

const STATUS_META: Record<
  ClaimStatus,
  { label: string; className: string; Icon: React.ElementType }
> = {
  LIVE: {
    label: 'LIVE',
    className: 'border-emerald-500/40 text-emerald-300 bg-emerald-500/10',
    Icon: CheckCircle2
  },
  BETA: {
    label: 'BETA',
    className: 'border-amber-500/40 text-amber-300 bg-amber-500/10',
    Icon: FlaskConical
  },
  ROADMAP: {
    label: 'ROADMAP',
    className: 'border-slate-500/40 text-slate-300 bg-slate-500/10',
    Icon: Map
  }
};

interface ClaimLabelProps {
  status: ClaimStatus;
  className?: string;
}

export function ClaimLabel({ status, className = '' }: ClaimLabelProps) {
  const meta = STATUS_META[status];
  const Icon = meta.Icon;

  return (
    <span
      title={CLAIM_MEANING[status]}
      aria-label={`Claim status: ${meta.label}. ${CLAIM_MEANING[status]}`}
      className={`inline-flex items-center gap-1 text-[10px] font-mono uppercase px-2 py-0.5 rounded-full border whitespace-nowrap ${meta.className} ${className}`}
    >
      <Icon className="w-3 h-3" aria-hidden="true" />
      {meta.label}
    </span>
  );
}
