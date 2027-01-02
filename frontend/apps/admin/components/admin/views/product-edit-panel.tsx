'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Button, Card, Field, Input } from '@nasven/ui';
import { Info } from 'lucide-react';
import { adminApi } from '@/lib/admin-api';
import {
  MAX_UNITS, MIN_UNITS, ProductConflictError, ReauthRequiredError, diffProduct, formatRupees, paiseToRupeeInput,
  productsApi, rupeesToPaise, type ProductChange, type AdminProduct, type ProductStatus,
} from '@/lib/products-api';

interface Props {
  product: AdminProduct;
  token: string;
  onSaved: (product: AdminProduct) => void;
  onCancel: () => void;
  /** Called on 409 with the change that was refused; the parent reloads and remounts the panel. */
  onConflict: (attempted: ProductChange) => void;
  /** Shown on open, e.g. after a conflict refresh. */
  initialError?: string;
}

const STATUS_LABEL: Record<ProductStatus, string> = { ACTIVE: 'सक्रिय (ACTIVE)', ARCHIVED: 'संग्रहित (ARCHIVED)' };

export function ProductEditPanel({ product, token, onSaved, onCancel, onConflict, initialError = '' }: Props) {
  const [price, setPrice] = useState(paiseToRupeeInput(product.amount_paise));
  const [units, setUnits] = useState(product.report_units === null ? '' : String(product.report_units));
  const [status, setStatus] = useState<ProductStatus>(product.status);
  const [stage, setStage] = useState<'edit' | 'confirm'>('edit');
  const [priceError, setPriceError] = useState('');
  const [unitsError, setUnitsError] = useState('');
  const [error, setError] = useState(initialError);
  const [needReauth, setNeedReauth] = useState(false);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => { heading.current?.focus(); }, [stage]);

  /** Pure validation of the form; never sets state (safe to call during render). */
  function validate() {
    const money = rupeesToPaise(price);
    let unitsMessage = '';
    let nextUnits: number | null = null;
    if (product.report_units !== null) {
      const n = Number(units);
      if (units.trim() !== '' && Number.isInteger(n) && n >= MIN_UNITS && n <= MAX_UNITS) nextUnits = n;
      else unitsMessage = `इकाइयाँ ${MIN_UNITS} से ${MAX_UNITS} के बीच पूर्ण संख्या होनी चाहिए।`;
    }
    const next = money.ok && !unitsMessage ? { amount_paise: money.paise, status, report_units: nextUnits } : null;
    return { next, priceMessage: money.ok ? '' : money.message, unitsMessage };
  }

  function parsed() {
    const result = validate();
    setPriceError(result.priceMessage);
    setUnitsError(result.unitsMessage);
    return result.next;
  }

  function review(event: FormEvent) {
    event.preventDefault();
    setError('');
    const next = parsed();
    if (!next) return;
    if (Object.keys(diffProduct(product, next)).length === 0) {
      setError('कोई बदलाव नहीं किया गया है।');
      return;
    }
    setStage('confirm');
  }

  async function save() {
    const next = parsed();
    if (!next || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError('');
    let attempted: ProductChange = {};
    try {
      if (needReauth) {
        const reauth = await adminApi.reauthenticate(token, password);
        if (!reauth.success) {
          setError('पासवर्ड सही नहीं है या पुनः प्रमाणीकरण विफल रहा।');
          return;
        }
        setNeedReauth(false);
      }
      const change = diffProduct(product, next);
      attempted = change;
      onSaved(await productsApi.update(token, product, change));
    } catch (err) {
      if (err instanceof ReauthRequiredError) {
        setNeedReauth(true);
        setError('सुरक्षा के लिए अपना पासवर्ड दोबारा दर्ज करें, फिर सहेजें।');
      } else if (err instanceof ProductConflictError) {
        setError(err.message);
        onConflict(attempted);
      } else {
        setError(err instanceof Error ? err.message : 'अनुरोध विफल हुआ।');
      }
    } finally {
      setPassword('');
      busyRef.current = false;
      setBusy(false);
    }
  }

  const preview = validate().next;
  const change = preview ? diffProduct(product, preview) : {};

  return (
    <Card className="min-w-0">
      <h2 ref={heading} tabIndex={-1} className="text-lg font-semibold">
        {stage === 'edit' ? 'उत्पाद संपादित करें' : 'बदलाव की पुष्टि करें'}: {product.name}
      </h2>
      <p className="ns-card-desc">कोड: {product.product_code} · प्रकार: {product.product_kind} · मुद्रा: {product.currency}</p>
      {error && <p role="alert" className="mt-3 rounded-lg bg-danger-soft border border-danger-border text-danger-strong px-4 py-3 text-sm">{error}</p>}

      {stage === 'edit' ? (
        <form onSubmit={review} noValidate className="space-y-5 mt-5">
          <Field htmlFor="product-price" label="मूल्य (₹ में)" hint="अधिकतम दो दशमलव। कम से कम ₹1।" error={priceError || undefined}>
            <Input id="product-price" inputMode="decimal" autoComplete="off" value={price} onChange={e => { setPrice(e.target.value); setPriceError(''); }} />
          </Field>
          {product.report_units !== null && (
            <Field htmlFor="product-units" label={`एक भुगतान पर PDF रिपोर्ट (${MIN_UNITS} से ${MAX_UNITS})`} error={unitsError || undefined}>
              <Input id="product-units" type="number" min={MIN_UNITS} max={MAX_UNITS} step={1} value={units} onChange={e => { setUnits(e.target.value); setUnitsError(''); }} />
            </Field>
          )}
          <fieldset>
            <legend className="ns-field-label mb-2">स्थिति</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {(['ACTIVE', 'ARCHIVED'] as const).map(value => (
                <label key={value} className={`flex items-center gap-3 rounded-lg border p-3 cursor-pointer ${status === value ? 'border-accent-border bg-accent-soft' : 'border-line bg-surface-2'}`}>
                  <input type="radio" name="product-status" className="accent-accent" checked={status === value} onChange={() => setStatus(value)} />
                  <span className="text-sm font-semibold">{STATUS_LABEL[value]}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="flex flex-wrap gap-2">
            <Button type="submit">बदलाव जाँचें</Button>
            <Button variant="ghost" onClick={onCancel}>रद्द करें</Button>
          </div>
        </form>
      ) : (
        <div className="space-y-4 mt-5">
          <ul className="space-y-2 text-sm" aria-label="किए जाने वाले बदलाव">
            {change.amount_paise !== undefined && <li>मूल्य: पुराना {formatRupees(product.amount_paise)} → नया <strong>{formatRupees(change.amount_paise)}</strong></li>}
            {change.report_units !== undefined && <li>एक भुगतान पर PDF: {product.report_units} → <strong>{change.report_units}</strong></li>}
            {change.status !== undefined && <li>स्थिति: {STATUS_LABEL[product.status]} → <strong>{STATUS_LABEL[change.status]}</strong></li>}
          </ul>
          <div className="flex items-start gap-2 rounded-lg border border-warn-border bg-warn-soft p-3 text-sm">
            <Info size={17} className="shrink-0 mt-0.5" aria-hidden="true" />
            <p>
              केवल नए orders पर लागू होगा; पहले बने orders का मूल्य और खरीदे गए PDF नहीं बदलेंगे।
              {change.status === 'ARCHIVED' && ' संग्रहित होने पर यह उत्पाद checkout में नहीं दिखेगा और नया order नहीं बनेगा।'}
              {' '}यह बदलाव audit log में दर्ज होगा।
            </p>
          </div>
          {needReauth && (
            <Field htmlFor="product-reauth" label="अपना पासवर्ड दोबारा दर्ज करें">
              <Input id="product-reauth" type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} />
            </Field>
          )}
          <div className="flex flex-wrap gap-2">
            <Button disabled={busy || (needReauth && password === '')} onClick={() => void save()}>{busy ? 'सहेजा जा रहा है…' : 'पुष्टि करें और सहेजें'}</Button>
            <Button variant="ghost" disabled={busy} onClick={() => { setStage('edit'); setNeedReauth(false); setError(''); }}>वापस जाएँ</Button>
          </div>
        </div>
      )}
    </Card>
  );
}
