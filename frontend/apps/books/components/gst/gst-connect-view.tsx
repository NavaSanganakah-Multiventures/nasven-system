'use client';

import { useCallback, useEffect, useState } from 'react';
import { KeyRound, PlugZap, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react';
import { booksApi } from '@/lib/api';
import type { GstCredential, SaveGstCredentialInput } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input, Label, Select } from '@/components/ui/field';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDateTime } from '@/lib/format';

const EMPTY: SaveGstCredentialInput = {
  provider: 'GSP',
  providerName: '',
  gstin: '',
  environment: 'PRODUCTION',
  baseUrl: '',
  clientId: '',
  clientSecret: '',
  username: '',
  password: '',
};

export function GstConnectView() {
  const [credentials, setCredentials] = useState<GstCredential[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<SaveGstCredentialInput>(EMPTY);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setCredentials(await booksApi.listGstCredentials());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Credentials could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      await booksApi.saveGstCredential(form);
      setForm(EMPTY);
      setShowForm(false);
      setMessage('Credentials saved. Run "Test connection" to verify them.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The credentials could not be saved.');
    } finally {
      setSaving(false);
    }
  }

  async function test(id: string) {
    setTesting(id);
    setMessage(null);
    setError(null);
    try {
      const result = await booksApi.testGstCredential(id);
      setMessage(result.message);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The connection test failed.');
      await load();
    } finally {
      setTesting(null);
    }
  }

  async function remove(id: string) {
    setError(null);
    try {
      await booksApi.deleteGstCredential(id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The credential could not be removed.');
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="GST API"
        title="Connect your GST account"
        description="Your GSTIN, and the API credentials your portal issued. Keys are encrypted before they touch the database and are never shown again — not to us, not to your staff."
        actions={
          <>
            <Button variant="secondary" onClick={() => void load()}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Refresh
            </Button>
            <Button variant="primary" onClick={() => setShowForm((open) => !open)}>
              <PlugZap className="h-3.5 w-3.5" aria-hidden="true" />
              Connect GST
            </Button>
          </>
        }
      />

      {message ? (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">{message}</div>
      ) : null}
      {error ? (
        <div className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">{error}</div>
      ) : null}

      <Card className="p-5">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brass-300" aria-hidden="true" />
          <div className="text-xs leading-relaxed text-slate-500">
            <p className="text-slate-300">How this works</p>
            <p className="mt-1">
              Enable API access on your IRP or GSP portal as the taxpayer. You will get a client id, a client secret and a
              username/password pair. Paste them here once. Every e-invoice we raise afterwards is signed by your account,
              never by a shared one.
            </p>
          </div>
        </div>
      </Card>

      {showForm ? (
        <Card className="p-5">
          <CardHeader title="Add credentials" description="Nothing is verified until you run a connection test." />
          <form className="mt-4 grid gap-4 sm:grid-cols-2" onSubmit={submit}>
            <div>
              <Label htmlFor="gstin">GSTIN</Label>
              <Input
                id="gstin"
                value={form.gstin}
                onChange={(event) => setForm({ ...form, gstin: event.target.value.toUpperCase() })}
                placeholder="23AAMCN2157L1Z8"
                required
              />
            </div>
            <div>
              <Label htmlFor="provider">Route</Label>
              <Select
                id="provider"
                value={form.provider}
                onChange={(event) => setForm({ ...form, provider: event.target.value as SaveGstCredentialInput['provider'] })}
              >
                <option value="GSP">GSP partner gateway</option>
                <option value="IRP_DIRECT">Direct IRP account</option>
                <option value="MANUAL">Manual upload only</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="provider-name">Provider</Label>
              <Input
                id="provider-name"
                value={form.providerName ?? ''}
                onChange={(event) => setForm({ ...form, providerName: event.target.value })}
                placeholder="iris / cleartax / cygnet / nic"
              />
            </div>
            <div>
              <Label htmlFor="environment">Environment</Label>
              <Select
                id="environment"
                value={form.environment}
                onChange={(event) => setForm({ ...form, environment: event.target.value as SaveGstCredentialInput['environment'] })}
              >
                <option value="PRODUCTION">Production</option>
                <option value="SANDBOX">Sandbox</option>
              </Select>
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="base-url">API base URL</Label>
              <Input
                id="base-url"
                value={form.baseUrl ?? ''}
                onChange={(event) => setForm({ ...form, baseUrl: event.target.value })}
                placeholder="https://api.provider.example/gst"
              />
            </div>
            <div>
              <Label htmlFor="client-id">Client ID</Label>
              <Input
                id="client-id"
                value={form.clientId ?? ''}
                onChange={(event) => setForm({ ...form, clientId: event.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="client-secret">Client secret</Label>
              <Input
                id="client-secret"
                type="password"
                value={form.clientSecret ?? ''}
                onChange={(event) => setForm({ ...form, clientSecret: event.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="username">Username</Label>
              <Input
                id="username"
                value={form.username ?? ''}
                onChange={(event) => setForm({ ...form, username: event.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                value={form.password ?? ''}
                onChange={(event) => setForm({ ...form, password: event.target.value })}
              />
            </div>
            <div className="sm:col-span-2 flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setShowForm(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" loading={saving}>
                Save credentials
              </Button>
            </div>
          </form>
        </Card>
      ) : null}

      <Card className="overflow-hidden">
        <div className="border-b border-white/5 px-5 py-4">
          <CardHeader
            title="Connected accounts"
            description={`${credentials.length} credential set${credentials.length === 1 ? '' : 's'} · secrets are masked`}
          />
        </div>
        {loading ? (
          <div className="space-y-2 p-5">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : credentials.length === 0 ? (
          <EmptyState
            icon={KeyRound}
            title="No GST account connected"
            description="Until a credential is added, e-invoices stay in MANUAL mode — the payload is prepared and saved, but nothing is filed."
          />
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-[0.14em] text-slate-500">
                <th className="px-5 py-2 font-medium">GSTIN</th>
                <th className="px-5 py-2 font-medium">Route</th>
                <th className="px-5 py-2 font-medium">Environment</th>
                <th className="px-5 py-2 font-medium">Status</th>
                <th className="px-5 py-2 font-medium">Verified</th>
                <th className="px-5 py-2" />
              </tr>
            </thead>
            <tbody>
              {credentials.map((credential) => (
                <tr key={credential.id} className="border-t border-white/5">
                  <td className="px-5 py-2.5 font-mono text-xs text-slate-300">{credential.gstin}</td>
                  <td className="px-5 py-2.5 text-slate-400">
                    {credential.provider}
                    {credential.providerName ? <span className="ml-2 text-[11px] text-slate-600">{credential.providerName}</span> : null}
                  </td>
                  <td className="px-5 py-2.5 text-slate-500">{credential.environment}</td>
                  <td className="px-5 py-2.5 text-[11px]">
                    <span
                      className={
                        credential.status === 'CONNECTED'
                          ? 'text-emerald-400'
                          : credential.status === 'FAILED'
                            ? 'text-danger'
                            : 'text-amber-400'
                      }
                    >
                      {credential.status}
                    </span>
                  </td>
                  <td className="px-5 py-2.5 text-[11px] text-slate-500">{formatDateTime(credential.lastVerifiedAt)}</td>
                  <td className="px-5 py-2.5 text-right">
                    <div className="flex justify-end gap-2">
                      <Button size="sm" variant="secondary" loading={testing === credential.id} onClick={() => void test(credential.id)}>
                        Test
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => void remove(credential.id)}>
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
