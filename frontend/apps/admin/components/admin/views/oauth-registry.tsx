'use client';

import { useState } from 'react';
import { Button, Card, Field, Input, StatusBadge } from '@nasven/ui';
import { ClipboardCopy, RefreshCw, Search, ShieldOff } from 'lucide-react';
import type { OAuthClient } from '@/lib/oauth-clients-api';

interface OAuthRegistryProps {
  clients: OAuthClient[];
  loading: boolean;
  error: string;
  busy: boolean;
  onRefresh: () => void;
  onCopy: (id: string) => void;
  onDeactivate: (row: OAuthClient) => void;
}

export function OAuthRegistry({ clients, loading, error, busy, onRefresh, onCopy, onDeactivate }: OAuthRegistryProps) {
  const [search, setSearch] = useState('');
  const query = search.trim().toLowerCase();
  const rows = clients.filter(row => [row.name, row.client_id, ...row.redirect_uris].some(value => value.toLowerCase().includes(query)));

  return (
    <Card className="min-w-0">
      <div className="flex flex-wrap justify-between items-start gap-3">
        <div>
          <h2 className="text-lg font-semibold">Registered clients</h2>
          <p className="ns-card-desc">{loading || error ? 'अधिकतम 200 नवीनतम clients' : `${clients.length} registered · ${clients.filter(row => row.is_active).length} active (latest 200 max)`}</p>
        </div>
        <Button variant="ghost" disabled={loading || busy} onClick={onRefresh}><RefreshCw size={16} aria-hidden="true" /> Refresh</Button>
      </div>
      <div className="mt-4">
        <Field label="Search clients" htmlFor="oauth-client-search">
          <Input id="oauth-client-search" type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Name, client ID or redirect URI" />
        </Field>
      </div>
      <div className="mt-4" aria-busy={loading}>
        {loading ? <p role="status" className="rounded-lg border border-line bg-surface-2 p-5 text-sm text-muted">Clients लोड हो रहे हैं…</p>
          : error ? <p role="alert" className="rounded-lg border border-danger-border bg-danger-soft p-4 text-sm text-danger-strong">{error}</p>
            : rows.length === 0 ? (
              <p role="status" className="rounded-lg border border-line bg-surface-2 p-5 text-sm text-muted flex items-start gap-2"><Search size={18} className="shrink-0" aria-hidden="true" />{query ? 'कोई matching client नहीं मिला। Search बदलें।' : 'अभी कोई OAuth client पंजीकृत नहीं है। Create OAuth client से शुरुआत करें।'}</p>
            ) : (
              <ul className="divide-y divide-line rounded-xl border border-line overflow-hidden" aria-label="Registered OAuth clients">
                {rows.map(row => (
                  <li key={row.client_id} className="p-3 sm:p-4 space-y-3 min-w-0">
                    <div className="flex flex-wrap justify-between items-start gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold break-all">{row.name}</p>
                        <p className="mt-1 text-xs text-muted">{row.is_public ? 'Public / PKCE' : 'Confidential'}</p>
                      </div>
                      <StatusBadge tone={row.is_active ? 'ok' : 'neutral'}>{row.is_active ? 'Active' : 'Inactive'}</StatusBadge>
                    </div>
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 min-w-0">
                      <code className="text-xs select-all break-all bg-surface-2 border border-line rounded-lg px-2.5 py-2 flex-1 min-w-0">{row.client_id}</code>
                      <Button variant="ghost" className="self-start sm:self-auto" aria-label={`Copy ID for ${row.name} (${row.client_id})`} onClick={() => onCopy(row.client_id)}><ClipboardCopy size={15} aria-hidden="true" /> Copy ID</Button>
                    </div>
                    <div className="flex flex-col sm:flex-row sm:justify-between items-start gap-2">
                      <details className="min-w-0 w-full sm:flex-1">
                        <summary className="cursor-pointer text-sm text-text-soft py-2">{row.redirect_uris.length} redirect URI{row.redirect_uris.length === 1 ? '' : 's'}</summary>
                        <ul className="mt-1 space-y-1 text-xs text-muted">{row.redirect_uris.map(uri => <li key={uri} className="break-all">{uri}</li>)}</ul>
                      </details>
                      {row.is_active && <Button variant="ghost-danger" disabled={busy} aria-label={`Deactivate ${row.name} (${row.client_id})`} onClick={() => onDeactivate(row)}><ShieldOff size={15} aria-hidden="true" /> Deactivate</Button>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
      </div>
      <p className="ns-field-hint mt-3">मौजूदा client secrets कभी सूची में नहीं दिखते।</p>
    </Card>
  );
}
