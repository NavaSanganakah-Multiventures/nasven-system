'use client';

import React from 'react';

interface ResultCardRecord {
  id?: string;
  invoice_number?: string;
  customer_name?: string;
  due_date?: string;
  balance?: number | string;
  total_amount?: number | string;
  class?: string;
  name?: string;
  parent?: string;
  phone?: string;
  subject?: string;
  priority?: string;
  policy?: {
    name?: string;
    status?: string;
    autonomy?: string;
    policy?: { action?: { tool?: string } };
  };
  preview?: {
    affected?: number;
    totalAmountPaise?: number;
  };
}

/** The API stores tool_results as an array, but an object card is also valid. */
const asCards = (value: unknown): ResultCardRecord[] =>
  (Array.isArray(value) ? value : value ? [value] : []) as ResultCardRecord[];

export function AiCopilotResultCards({ toolResults }: { toolResults: unknown }) {
  const cards = asCards(toolResults);
  if (cards.length === 0) return null;
  const first = cards[0];

  return (
    <div className="pt-2 border-t border-slate-800/80 space-y-1.5 font-sans">
      {first?.invoice_number && (
        <div className="space-y-1">
          {cards.slice(0, 5).map((inv) => (
            <div
              key={inv.id}
              className="p-2 rounded-lg bg-slate-950/70 border border-slate-800 flex items-center justify-between"
            >
              <div>
                <div className="font-mono font-bold text-amber-400">{inv.invoice_number}</div>
                <div className="text-[10px] text-slate-400">
                  {inv.customer_name} · Due: {inv.due_date || 'Receipt'}
                </div>
              </div>
              <div className="text-right">
                <div className="font-mono font-bold text-rose-400">
                  ₹{Number((inv.balance === '' ? undefined : inv.balance) ?? inv.total_amount ?? 0).toLocaleString('en-IN')}
                </div>
                <span className="text-[9px] px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-400 font-mono">
                  UNPAID
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {first?.class && (
        <div className="space-y-1">
          {cards.slice(0, 5).map((abs, i) => (
            <div
              key={i}
              className="p-2 rounded-lg bg-slate-950/70 border border-slate-800 flex items-center justify-between"
            >
              <div>
                <div className="font-medium text-slate-200">
                  {abs.name} (Class {abs.class})
                </div>
                <div className="text-[10px] text-slate-400">
                  Parent: {abs.parent || 'Guardian'} · {abs.phone || 'No phone'}
                </div>
              </div>
              <span className="text-[9px] px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-400 font-mono">
                ABSENT
              </span>
            </div>
          ))}
        </div>
      )}

      {first?.subject && first?.priority && (
        <div className="space-y-1">
          {cards.slice(0, 5).map((tkt) => (
            <div
              key={tkt.id}
              className="p-2 rounded-lg bg-slate-950/70 border border-slate-800 flex items-center justify-between"
            >
              <div>
                <div className="font-medium text-slate-200">{tkt.subject}</div>
                <div className="text-[10px] text-slate-400">
                  Client: {tkt.customer_name || 'Anonymous'}
                </div>
              </div>
              <span
                className={`text-[9px] px-1.5 py-0.5 rounded font-mono ${
                  tkt.priority === 'URGENT'
                    ? 'bg-rose-500/20 text-rose-400'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                {tkt.priority}
              </span>
            </div>
          ))}
        </div>
      )}

      {first?.policy && (
        <div className="p-2 rounded-lg bg-slate-950/70 border border-amber-500/30 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <div className="font-medium text-amber-300">{first.policy.name}</div>
            <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-400 font-mono">
              {first.policy.status}
            </span>
          </div>
          <div className="text-[10px] text-slate-400 font-mono">
            {first.policy.policy?.action?.tool} · {first.policy.autonomy}
          </div>
          {typeof first.preview?.affected === 'number' && (
            <div className="text-[10px] text-slate-400">
              Aaj prabhav: {first.preview.affected} records
              {(first.preview?.totalAmountPaise ?? 0) > 0
                ? ` · ₹${(Number(first.preview.totalAmountPaise) / 100).toLocaleString('en-IN')}`
                : ''}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
