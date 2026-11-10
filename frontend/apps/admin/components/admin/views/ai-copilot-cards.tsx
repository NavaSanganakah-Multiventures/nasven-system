'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * AI Copilot — rich result cards and the message bubble
 *
 * Split out of the view so each file stays inside the Rule 06 budget.
 */

import React from 'react';
import { Bot } from 'lucide-react';
import type { CopilotMessage } from './ai-copilot.types';

/** The API stores tool_results as an array, but an object card is also valid. */
export const asCards = (value: any): any[] => (Array.isArray(value) ? value : value ? [value] : []);

export function CopilotCards({ results }: { results: any }) {
  const cards = asCards(results);
  if (cards.length === 0) return null;
  const first = cards[0];

  return (
    <div className="pt-2 border-t border-slate-800/80 space-y-1.5 font-sans">
      {/* Invoices */}
      {first?.invoice_number && (
        <div className="space-y-1">
          {cards.slice(0, 5).map((inv: any) => (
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
                  ₹{Number(inv.balance || inv.total_amount).toLocaleString('en-IN')}
                </div>
                <span className="text-[9px] px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-400 font-mono">
                  UNPAID
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Absentees */}
      {first?.class && (
        <div className="space-y-1">
          {cards.slice(0, 5).map((abs: any, i: number) => (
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

      {/* Support tickets */}
      {first?.subject && first?.priority && (
        <div className="space-y-1">
          {cards.slice(0, 5).map((tkt: any) => (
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

      {/* Policy draft (never auto-activated — needs confirmation) */}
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
              {first.preview?.totalAmountPaise > 0
                ? ` · ₹${(first.preview.totalAmountPaise / 100).toLocaleString('en-IN')}`
                : ''}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function MessageBubble({ message }: { message: CopilotMessage }) {
  const isUser = message.role === 'user';

  return (
    <div className={`flex gap-3 max-w-3xl ${isUser ? 'ml-auto justify-end' : 'mr-auto justify-start'}`}>
      {!isUser && (
        <div className="w-7 h-7 rounded-lg bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center shrink-0 mt-0.5">
          <Bot className="w-4 h-4" />
        </div>
      )}

      <div
        className={`p-3.5 rounded-2xl text-xs space-y-2.5 max-w-xl leading-relaxed shadow-sm ${
          isUser
            ? 'bg-amber-500 text-slate-950 font-medium rounded-tr-none'
            : 'bg-slate-900 border border-slate-800 text-slate-200 rounded-tl-none'
        }`}
      >
        <div className="whitespace-pre-wrap">{message.content}</div>
        <CopilotCards results={message.tool_results} />
      </div>
    </div>
  );
}
