'use client';

import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatINR, toNumber } from '@/lib/format';

export interface DraftLineItem {
  key: string;
  description: string;
  qty: number;
  unitPrice: number;
}

export function createDraftLine(key = 'line-1'): DraftLineItem {
  return { key, description: '', qty: 1, unitPrice: 0 };
}

export function LineItemsEditor({
  items,
  onChange,
}: {
  items: DraftLineItem[];
  onChange: (items: DraftLineItem[]) => void;
}) {
  function update(index: number, patch: Partial<DraftLineItem>) {
    onChange(items.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item)));
  }

  function addLine() {
    onChange([...items, createDraftLine(`line-${Date.now()}-${items.length}`)]);
  }

  function removeLine(index: number) {
    if (items.length === 1) return;
    onChange(items.filter((_, itemIndex) => itemIndex !== index));
  }

  return (
    <div className="space-y-3">
      <div className="hidden grid-cols-[1fr_72px_128px_100px_32px] gap-2 px-1 text-[10px] uppercase tracking-[0.14em] text-slate-600 md:grid">
        <span>Description</span>
        <span className="text-right">Qty</span>
        <span className="text-right">Unit price</span>
        <span className="text-right">Amount</span>
        <span />
      </div>

      {items.map((item, index) => {
        const amount = toNumber(item.qty) * toNumber(item.unitPrice);
        return (
          <div
            key={item.key}
            className="rounded-xl border border-white/[0.07] bg-white/[0.018] p-3 md:border-0 md:bg-transparent md:p-0"
          >
            <div className="grid gap-2.5 md:grid-cols-[1fr_72px_128px_100px_32px] md:items-center">
              <div>
                <label className="mb-1 block text-[10px] uppercase tracking-[0.14em] text-slate-600 md:hidden">
                  Description
                </label>
                <input
                  value={item.description}
                  onChange={(event) => update(index, { description: event.target.value })}
                  placeholder="Goods or service description"
                  required
                  className="h-9 w-full rounded-lg border border-white/[0.08] bg-ink-950/50 px-3 text-xs text-slate-200 placeholder:text-slate-600 focus:border-brass-400/40 focus:outline-none focus:ring-2 focus:ring-brass-400/10"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] uppercase tracking-[0.14em] text-slate-600 md:hidden">
                  Qty
                </label>
                <input
                  type="number"
                  min={0}
                  step="1"
                  value={item.qty === 0 ? '' : item.qty}
                  onChange={(event) =>
                    update(index, { qty: event.target.value === '' ? 0 : Number(event.target.value) })
                  }
                  placeholder="1"
                  required
                  className="tabular h-9 w-full rounded-lg border border-white/[0.08] bg-ink-950/50 px-2 text-right text-xs text-slate-200 placeholder:text-slate-600 focus:border-brass-400/40 focus:outline-none focus:ring-2 focus:ring-brass-400/10"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] uppercase tracking-[0.14em] text-slate-600 md:hidden">
                  Unit price
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={item.unitPrice === 0 ? '' : item.unitPrice}
                  onChange={(event) =>
                    update(index, {
                      unitPrice: event.target.value === '' ? 0 : Number(event.target.value),
                    })
                  }
                  placeholder="0.00"
                  required
                  className="tabular h-9 w-full rounded-lg border border-white/[0.08] bg-ink-950/50 px-2 text-right text-xs text-slate-200 placeholder:text-slate-600 focus:border-brass-400/40 focus:outline-none focus:ring-2 focus:ring-brass-400/10"
                />
              </div>
              <p className="tabular hidden text-right text-xs text-slate-400 md:block">{formatINR(amount)}</p>
              <div className="flex items-center justify-between gap-2 md:justify-end">
                <p className="tabular text-xs text-slate-400 md:hidden">Amount {formatINR(amount)}</p>
                <button
                  type="button"
                  onClick={() => removeLine(index)}
                  disabled={items.length === 1}
                  className="rounded-lg p-1.5 text-slate-600 transition-colors hover:bg-danger/10 hover:text-danger disabled:pointer-events-none disabled:opacity-30"
                  aria-label={`Remove line item ${index + 1}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        );
      })}

      <Button type="button" variant="ghost" size="sm" onClick={addLine} className="text-brass-300/80">
        <Plus className="h-3.5 w-3.5" />
        Add line item
      </Button>
    </div>
  );
}
