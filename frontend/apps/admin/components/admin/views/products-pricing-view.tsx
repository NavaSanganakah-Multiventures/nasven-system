'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Button, Card, DataTable, StatusBadge, type DataTableColumn } from '@nasven/ui';
import { CheckCircle2, Pencil, RefreshCw, Tag } from 'lucide-react';
import { ProductEditPanel } from './product-edit-panel';
import { conflictMessage, formatRupees, productsApi, type AdminProduct, type ProductChange } from '@/lib/products-api';

function formatWhen(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
}

export function ProductsPricingView({ token }: { token: string }) {
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [notice, setNotice] = useState('');
  const [editing, setEditing] = useState<AdminProduct | null>(null);
  const [conflict, setConflict] = useState('');
  const generation = useRef(0);
  const returnTo = useRef<string | null>(null);

  const reload = useCallback(async () => {
    const id = ++generation.current;
    setLoading(true);
    setLoadError('');
    try {
      const rows = await productsApi.list(token);
      if (id === generation.current) setProducts(rows);
    } catch (err) {
      if (id === generation.current) setLoadError(err instanceof Error ? err.message : 'उत्पाद लोड नहीं हुए।');
    } finally {
      if (id === generation.current) setLoading(false);
    }
  }, [token]);

  const invalidate = useCallback(() => { generation.current++; }, []);

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => { if (!cancelled) void reload(); });
    return () => { cancelled = true; invalidate(); };
  }, [invalidate, reload]);

  function closePanel() {
    const code = returnTo.current;
    setEditing(null);
    setConflict('');
    if (code) setTimeout(() => document.getElementById(`edit-product-${code}`)?.focus(), 0);
  }

  /** 409: load the server's current row into the panel so a retry uses its new updated_at. */
  async function handleConflict(stale: AdminProduct, attempted: ProductChange) {
    const id = ++generation.current;
    try {
      const { rows, product } = await productsApi.refresh(token, stale.product_code);
      if (id !== generation.current) return;
      setProducts(rows);
      if (!product) {
        closePanel();
        setNotice(`"${stale.name}" अब सूची में नहीं है।`);
        return;
      }
      setConflict(conflictMessage(attempted));
      setEditing(product);
    } catch (err) {
      if (id !== generation.current) return;
      closePanel();
      setLoadError(err instanceof Error ? err.message : 'उत्पाद लोड नहीं हुए।');
    }
  }

  const columns: DataTableColumn<AdminProduct>[] = [
    { key: 'name', label: 'नाम', render: p => <span className="font-semibold">{p.name}</span> },
    { key: 'code', label: 'कोड', render: p => <code className="text-xs break-all">{p.product_code}</code> },
    { key: 'kind', label: 'प्रकार', render: p => p.product_kind },
    { key: 'price', label: 'मूल्य', align: 'right', render: p => formatRupees(p.amount_paise) },
    { key: 'units', label: 'एक भुगतान पर PDF', align: 'right', render: p => (p.report_units === null ? '—' : p.report_units) },
    {
      key: 'status', label: 'स्थिति',
      render: p => <StatusBadge tone={p.status === 'ACTIVE' ? 'ok' : 'neutral'}>{p.status === 'ACTIVE' ? 'सक्रिय' : 'संग्रहित'}</StatusBadge>,
    },
    { key: 'updated', label: 'अंतिम बदलाव', render: p => formatWhen(p.updated_at) },
    {
      key: 'action', label: 'कार्य',
      render: p => (
        <Button
          id={`edit-product-${p.product_code}`} variant="ghost" size="sm" aria-label={`${p.name} संपादित करें`}
          onClick={() => { returnTo.current = p.product_code; setNotice(''); setEditing(p); }}
        >
          <Pencil size={14} aria-hidden="true" /> संपादित करें
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-5 min-w-0 [&_:focus-visible]:outline-2 [&_:focus-visible]:outline-accent">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight flex items-center gap-2">
            <Tag aria-hidden="true" className="shrink-0 text-accent" /> उत्पाद और मूल्य (Products &amp; Pricing)
          </h1>
          <p className="text-sm text-muted mt-1 max-w-2xl">
            रिपोर्ट जैसे एकल-खरीद उत्पादों का मूल्य और स्थिति यहाँ बदलें। नया मूल्य केवल नए orders पर लागू होता है।
          </p>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge tone="accent">Superadmin only</StatusBadge>
          <Button variant="ghost" disabled={loading} onClick={() => void reload()}><RefreshCw size={16} aria-hidden="true" /> Refresh</Button>
        </div>
      </header>

      <p role="status" className={notice ? 'rounded-lg bg-surface border border-line text-text-soft px-4 py-3 text-sm flex items-center gap-2' : 'sr-only'}>
        {notice && <CheckCircle2 size={16} className="text-ok shrink-0" aria-hidden="true" />}{notice}
      </p>
      {loadError && <p role="alert" className="rounded-lg bg-danger-soft border border-danger-border text-danger-strong px-4 py-3 text-sm">{loadError}</p>}

      {editing && (
        <ProductEditPanel
          key={`${editing.product_code}-${editing.updated_at}`}
          initialError={conflict}
          product={editing}
          token={token}
          onCancel={closePanel}
          onConflict={attempted => void handleConflict(editing, attempted)}
          onSaved={saved => {
            setProducts(rows => rows.map(r => (r.product_code === saved.product_code ? saved : r)));
            setNotice(`"${saved.name}" सहेजा गया। बदलाव audit log में दर्ज है।`);
            closePanel();
          }}
        />
      )}

      <div aria-busy={loading}>
      <Card className="min-w-0 !p-0 overflow-hidden">
        <DataTable
          caption="सभी उत्पाद (सक्रिय और संग्रहित)"
          columns={columns}
          rows={products}
          rowKey={p => p.product_code}
          loading={loading}
          emptyTitle="कोई उत्पाद नहीं मिला।"
        />
      </Card>
      </div>
    </div>
  );
}
