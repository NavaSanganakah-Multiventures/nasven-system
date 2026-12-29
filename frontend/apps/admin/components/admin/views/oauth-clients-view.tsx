'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Button, Card, DataTable, Field, Input, StatusBadge } from '@nasven/ui';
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
  const [name, setName] = useState('');
  const [redirects, setRedirects] = useState('');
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
    if (fieldError) document.getElementById(fieldError.field === 'name' ? 'oauth-name' : 'oauth-redirects')?.focus();
  }, [fieldError]);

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
      const input = parseOAuthClient(name, redirects, publicClient);
      const result = await oauthClientsApi.create(token, input);
      setCreated(result);
      setNotice('नया OAuth client तैयार है। परिणाम नीचे है।');
      setName('');
      setRedirects('');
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
    <div className="space-y-6 min-w-0">
      <Card title="NASVEN Account · OAuth / OIDC Clients"
        description="केवल अधिकृत अनुप्रयोग पंजीकृत करें। Redirect URI का सटीक मिलान होगा। उपलब्ध scopes: openid, profile, email.">
        {error && <p role="alert" className="ns-field-error mt-3">{error}</p>}
        <p role="status" className="ns-field-hint mt-3">{notice}</p>
      </Card>

      {created ? (
        <Card>
          <h3 className="ns-card-title" ref={resultHeading} tabIndex={-1}>नया OAuth client तैयार है</h3>
          <p className="ns-card-desc">{created.name}</p>
          <div className="space-y-4 mt-3">
            <p className="text-sm text-foreground">
              {created.clientSecret
                ? 'Secret केवल अभी दिखाई देगा। इसे अपने सुरक्षित server secret manager में रखें। इस पृष्ठ से हटने या रिफ्रेश होने के बाद दोबारा नहीं मिलेगा।'
                : 'यह Public client है। Client secret नहीं है; PKCE (S256) आवश्यक है।'}
            </p>
            <div className="space-y-1">
              <p className="ns-field-label">Client ID</p>
              <code className="block break-all select-all">{created.clientId}</code>
              <Button variant="ghost" onClick={() => void copy(created.clientId, 'Client ID')}>Copy Client ID</Button>
            </div>
            {created.clientSecret && (
              <div className="space-y-1">
                <p className="ns-field-label">Client Secret</p>
                <code className="block break-all select-all">{created.clientSecret}</code>
                <Button variant="ghost" onClick={() => void copy(created.clientSecret!, 'Client Secret')}>Copy Client Secret</Button>
              </div>
            )}
            <Button onClick={dismissCreated}>सुरक्षित रख लिया — बंद करें</Button>
          </div>
        </Card>
      ) : (
        <Card>
          <h3 className="ns-card-title" ref={formHeading} tabIndex={-1}>नया OAuth client बनाएँ</h3>
          <p className="ns-card-desc">Confidential client का secret केवल निर्माण के बाद इसी पृष्ठ पर एक बार दिखेगा। निर्माण के दौरान पृष्ठ न छोड़ें।</p>
          <form onSubmit={createClient} noValidate className="space-y-4 mt-3">
            <Field htmlFor="oauth-name" label="Application name" error={fieldError?.field === 'name' ? fieldError.message : undefined}>
              <Input id="oauth-name" value={name} onChange={e => { setName(e.target.value); if (fieldError?.field === 'name') setFieldError(null); }} required minLength={2} maxLength={120} disabled={busy} autoComplete="off" />
            </Field>
            <Field htmlFor="oauth-type" label="Client type" hint="Server/backend: Confidential (secret). Browser/mobile: Public (PKCE, no secret).">
              <select id="oauth-type" className="ns-input" value={publicClient ? 'public' : 'confidential'}
                onChange={e => setPublicClient(e.target.value === 'public')} disabled={busy}>
                <option value="confidential">Confidential (Server-side)</option>
                <option value="public">Public (PKCE)</option>
              </select>
            </Field>
            <Field htmlFor="oauth-redirects" label="Redirect URIs" error={fieldError?.field === 'redirects' ? fieldError.message : undefined} hint="हर URI अलग पंक्ति में, अधिकतम 10। HTTPS; localhost/loopback पर HTTP भी।">
              <textarea id="oauth-redirects" className="ns-input" rows={3} value={redirects} required
                onChange={e => { setRedirects(e.target.value); if (fieldError?.field === 'redirects') setFieldError(null); }} disabled={busy} autoComplete="off" />
            </Field>
            <Button type="submit" disabled={busy}>{busy ? 'प्रक्रिया जारी…' : 'Create OAuth Client'}</Button>
          </form>
        </Card>
      )}

      <Card title="पंजीकृत OAuth clients" description="अधिकतम 200 नवीनतम clients। मौजूदा client secrets कभी सूची में नहीं दिखते।">
        <div className="space-y-3 mt-3">
          <Button variant="ghost" onClick={() => void reload(token)} disabled={loading || busy}>Refresh clients</Button>
          {loading && <p role="status" className="ns-field-hint">लोड हो रहा है…</p>}
          {listError ? <p role="alert" className="ns-field-error">{listError}</p> : (
            <DataTable rows={clients} rowKey={row => row.client_id} loading={loading}
              caption="Registered OAuth clients"
              emptyTitle="कोई OAuth client पंजीकृत नहीं है।"
              columns={[
                { key: 'name', label: 'Name / Client ID', render: row => (
                  <div className="space-y-1">
                    <p>{row.name}</p>
                    <code className="block break-all select-all">{row.client_id}</code>
                    <Button variant="ghost" aria-label={`Copy ID for ${row.name} (${row.client_id})`} onClick={() => void copy(row.client_id, 'Client ID')}>Copy ID</Button>
                  </div>
                ) },
                { key: 'redirects', label: 'Redirect URIs', render: row => (
                  <ul className="space-y-1 min-w-32">{row.redirect_uris.map(uri => <li key={uri} className="break-all">{uri}</li>)}</ul>
                ) },
                { key: 'type', label: 'Type', render: row => row.is_public ? 'Public / PKCE' : 'Confidential' },
                { key: 'status', label: 'Status', render: row =>
                  <StatusBadge tone={row.is_active ? 'ok' : 'neutral'}>{row.is_active ? 'Active' : 'Inactive'}</StatusBadge> },
                { key: 'action', label: 'Action', render: row => row.is_active
                  ? <Button variant="ghost-danger" aria-label={`Deactivate ${row.name} (${row.client_id})`} disabled={busy || Boolean(created)} onClick={() => void deactivate(row)}>Deactivate</Button>
                  : '—' },
              ]} />
          )}
        </div>
      </Card>
    </div>
  );
}
