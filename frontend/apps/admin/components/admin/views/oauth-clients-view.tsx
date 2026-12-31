'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Button, Card, Field, Input, StatusBadge } from '@nasven/ui';
import { CheckCircle2, ClipboardCopy, KeyRound, Plus, ShieldCheck, Trash2, Smartphone, Server } from 'lucide-react';
import { OAuthRegistry } from './oauth-registry';
import {
  oauthClientsApi, parseOAuthClient, OAuthClientValidationError, type OAuthClient, type CreatedOAuthClient,
} from '@/lib/oauth-clients-api';

export function OAuthClientsView({ token }: { token: string }) {
  const [clients, setClients] = useState<OAuthClient[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const generation = useRef(0);
  const currentToken = useRef(token);
  const [listError, setListError] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [fieldError, setFieldError] = useState<OAuthClientValidationError | null>(null);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const formHeading = useRef<HTMLHeadingElement>(null);
  const returnFocus = useRef(false);
  const lastFocusedError = useRef<OAuthClientValidationError | null>(null);
  const [name, setName] = useState('');
  const [redirects, setRedirects] = useState([{ id: 0, value: '' }]);
  const nextRedirectId = useRef(1);
  const pendingFocus = useRef<number | null>(null);
  const [publicClient, setPublicClient] = useState(false);
  // Only this mounted view holds the one-time result. No storage or URL state.
  const [created, setCreated] = useState<CreatedOAuthClient | null>(null);

  const reload = useCallback(async (authToken: string) => {
    const id = ++generation.current;
    setLoading(true);
    setListError('');
    try {
      const rows = await oauthClientsApi.list(authToken);
      if (id === generation.current) setClients(rows);
    } catch {
      if (id === generation.current) setListError('OAuth clients लोड नहीं हुए। पुनः प्रयास करें।');
    } finally {
      if (id === generation.current) setLoading(false);
    }
  }, []);

  const invalidate = useCallback(() => { generation.current++; }, []);

  useEffect(() => {
    currentToken.current = token;
    let cancelled = false;
    void Promise.resolve().then(() => { if (!cancelled) void reload(token); });
    return () => { cancelled = true; invalidate(); };
  }, [invalidate, reload, token]);

  useEffect(() => {
    if (created) resultHeading.current?.focus();
    else if (returnFocus.current) {
      returnFocus.current = false;
      formHeading.current?.focus();
    }
  }, [created]);

  useEffect(() => {
    if (fieldError === lastFocusedError.current) return;
    lastFocusedError.current = fieldError;
    if (fieldError) {
      const row = redirects[fieldError.rowIndex ?? 0];
      document.getElementById(fieldError.field === 'name' ? 'oauth-name' : `oauth-uri-${row?.id}`)?.focus();
    }
  }, [fieldError, redirects]);
  useEffect(() => {
    if (pendingFocus.current !== null) {
      document.getElementById(`oauth-uri-${pendingFocus.current}`)?.focus();
      pendingFocus.current = null;
    }
  }, [redirects]);

  function startAction() {
    if (busyRef.current) return false;
    busyRef.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    return true;
  }

  function endAction() {
    busyRef.current = false;
    setBusy(false);
  }

  async function createClient(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (created || !startAction()) return;
    setFieldError(null);
    try {
      const input = parseOAuthClient(name, redirects.map(row => row.value), publicClient);
      const result = await oauthClientsApi.create(token, input);
      setCreated(result);
      setNotice('नया OAuth client तैयार है। परिणाम नीचे है।');
      setName('');
      setRedirects([{ id: nextRedirectId.current++, value: '' }]);
      setPublicClient(false);
      await reload(currentToken.current);
    } catch (err) {
      if (err instanceof OAuthClientValidationError) setFieldError(err);
      else setError(err instanceof Error && err.message ? err.message : 'अनुरोध विफल हुआ।');
    } finally {
      endAction();
    }
  }

  async function deactivate(client: OAuthClient) {
    if (busyRef.current || created) return;
    if (!window.confirm(`"${client.name}" (${client.client_id}) को निष्क्रिय करें? नए authorization और token अनुरोध तुरंत बंद होंगे। इस क्रिया को यहाँ वापस नहीं किया जा सकता।`)) return;
    if (!startAction()) return;
    try {
      await oauthClientsApi.deactivate(token, client.client_id);
      setNotice('क्लाइंट निष्क्रिय किया गया।');
      await reload(currentToken.current);
    } catch {
      setError('क्लाइंट निष्क्रिय नहीं हुआ। सूची रिफ्रेश करके स्थिति जाँचें।');
    } finally {
      endAction();
    }
  }

  async function copy(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      setNotice(`${label} कॉपी हुआ।`);
    } catch {
      setNotice('Clipboard उपलब्ध नहीं है। दिख रहे मान को चुनकर कॉपी करें।');
    }
  }

  function dismissCreated() {
    returnFocus.current = true;
    setCreated(null);
    setNotice('');
  }

  return (
    <div className="space-y-5 min-w-0 [&_:focus-visible]:outline-2 [&_:focus-visible]:outline-accent">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight flex items-center gap-2"><KeyRound aria-hidden="true" className="shrink-0 text-accent" /> OAuth Clients</h1>
          <p className="text-sm text-muted mt-1 max-w-2xl">NASVEN Account से अपने applications को सुरक्षित रूप से जोड़ें।</p>
        </div>
        <StatusBadge tone="accent">Superadmin only</StatusBadge>
      </header>
      <p role="status" className={notice ? "rounded-lg bg-surface border border-line text-text-soft px-4 py-3 text-sm" : "sr-only"}>{notice}</p>
      {error && <p role="alert" className="rounded-lg bg-danger-soft border border-danger-border text-danger-strong px-4 py-3 text-sm">{error}</p>}
      <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] items-start">
      <Card className="min-w-0">
        {created ? (
          <div className="space-y-4">
            <h2 ref={resultHeading} tabIndex={-1} className="text-lg font-semibold flex items-center gap-2"><CheckCircle2 className="text-ok shrink-0" aria-hidden="true" /> नया OAuth client तैयार है</h2>
            <p className="text-sm text-muted break-all">{created.name} · {created.isPublic ? 'Public / PKCE' : 'Confidential'}</p>
            <div className="rounded-lg border border-warn-border bg-warn-soft p-3 text-sm text-foreground">
              {created.clientSecret ? 'Secret केवल अभी दिखाई देगा। इसे अपने सुरक्षित server secret manager में रखें। पृष्ठ छोड़ने या रिफ्रेश करने के बाद दोबारा नहीं मिलेगा।'
                : 'यह Public client है। Client secret नहीं है; PKCE (S256) आवश्यक है।'}
            </div>
            {[{ label: 'Client ID', value: created.clientId }, ...(created.clientSecret ? [{ label: 'Client Secret', value: created.clientSecret }] : [])].map(item => (
              <div key={item.label} className="space-y-2">
                <p className="ns-field-label">{item.label}</p>
                <code className="block rounded-lg border border-line bg-surface-2 p-3 text-xs break-all select-all">{item.value}</code>
                <Button variant="ghost" className="w-full sm:w-auto" onClick={() => void copy(item.value, item.label)}><ClipboardCopy size={16} aria-hidden="true" /> Copy {item.label}</Button>
              </div>
            ))}
            <Button className="w-full" onClick={dismissCreated}>सुरक्षित रख लिया — बंद करें</Button>
          </div>
        ) : (
          <>
            <h2 ref={formHeading} tabIndex={-1} className="text-lg font-semibold">Create OAuth client</h2>
            <p className="ns-card-desc">Application का नाम, प्रकार और सटीक callback URL दर्ज करें।</p>
            <form onSubmit={createClient} noValidate className="space-y-5 mt-5">
              <Field htmlFor="oauth-name" label="Application name" error={fieldError?.field === 'name' ? fieldError.message : undefined}>
                <Input id="oauth-name" placeholder="e.g. My server application" value={name} onChange={e => { setName(e.target.value); if (fieldError?.field === 'name') setFieldError(null); }} required minLength={2} maxLength={120} disabled={busy} autoComplete="off" />
              </Field>
              <fieldset disabled={busy}>
                <legend className="ns-field-label mb-2">Client type</legend>
                <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-1">
                  {[{ value: false, icon: Server, title: 'Confidential', desc: 'Backend / server · Client secret' }, { value: true, icon: Smartphone, title: 'Public', desc: 'Browser / mobile · PKCE (S256)' }].map(option => (
                    <label key={option.title} className={`flex items-start gap-3 rounded-lg border p-3 cursor-pointer ${publicClient === option.value ? 'border-accent-border bg-accent-soft' : 'border-line bg-surface-2'}`}>
                      <input type="radio" name="oauth-type" className="mt-1 accent-accent" checked={publicClient === option.value} onChange={() => setPublicClient(option.value)} />
                      <span className="min-w-0"><span className="flex items-center gap-2 font-semibold text-sm"><option.icon size={16} aria-hidden="true" />{option.title}</span><span className="text-xs text-muted block mt-1">{option.desc}</span></span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <fieldset disabled={busy} className="space-y-2">
                <legend className="ns-field-label">Authorized redirect URIs <span className="text-muted font-normal">({redirects.length}/10)</span></legend>
                <p id="oauth-uri-hint" className="ns-field-hint">HTTPS callback का हूबहू URL। केवल loopback पर HTTP; fragment नहीं।</p>
                {redirects.map((row, index) => (
                  <div key={row.id} className="flex items-start gap-2">
                    <div className="flex-1 min-w-0">
                      <Field htmlFor={`oauth-uri-${row.id}`} label={`Redirect URI ${index + 1}`} error={fieldError?.field === 'redirects' && (fieldError.rowIndex ?? 0) === index ? fieldError.message : undefined}>
                        <Input id={`oauth-uri-${row.id}`} type="url" aria-describedby="oauth-uri-hint" placeholder="https://app.example.com/auth/callback" required autoComplete="off" value={row.value} onChange={e => { setRedirects(rows => rows.map(r => r.id === row.id ? { ...r, value: e.target.value } : r)); if (fieldError?.field === 'redirects') setFieldError(null); }} />
                      </Field>
                    </div>
                    <Button variant="ghost-danger" className="mt-6 !px-2" aria-label={`Remove redirect URI ${index + 1}`} disabled={redirects.length === 1} onClick={() => { pendingFocus.current = redirects[index ? index - 1 : 1].id; setRedirects(rows => rows.filter(r => r.id !== row.id)); setFieldError(null); }}><Trash2 size={16} aria-hidden="true" /></Button>
                  </div>
                ))}
                <Button variant="ghost" disabled={redirects.length >= 10} onClick={() => { const id = nextRedirectId.current++; pendingFocus.current = id; setRedirects(rows => [...rows, { id, value: '' }]); }}><Plus size={16} aria-hidden="true" /> Add redirect URI</Button>
              </fieldset>
              <div className="flex items-start gap-2 text-xs text-muted"><ShieldCheck size={17} className="text-ok shrink-0" aria-hidden="true" /><p>{publicClient ? 'Secret नहीं बनेगा। Authorization के लिए PKCE आवश्यक है।' : 'Secret एक बार दिखेगा; इसे सुरक्षित server पर रखें।'} Scopes: openid, profile, email.</p></div>
              <Button type="submit" disabled={busy} className="w-full">{busy ? 'प्रक्रिया जारी…' : 'Create OAuth Client'}</Button>
            </form>
          </>
        )}
      </Card>
      <OAuthRegistry clients={clients} loading={loading} error={listError} busy={busy || Boolean(created)} onRefresh={() => void reload(token)}
        onCopy={id => void copy(id, 'Client ID')} onDeactivate={row => void deactivate(row)} />
      </div>
    </div>
  );
}
