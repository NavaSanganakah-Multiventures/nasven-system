'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  BadgeCheck,
  Building2,
  Cpu,
  Landmark,
  LogOut,
  RefreshCw,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { PageHeader } from '@/components/ui/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { ApiStatus } from '@/components/api-status';
import { PolicyItem, SettingRow } from './settings-parts';
import { useAuth } from '@/lib/auth-context';
import { useToast } from '@/components/toast';
import { apiBaseUrl } from '@/lib/api';
import {
  BRAND,
  CIN,
  GST_RATE,
  LEGAL_NAME,
  MODULE_NAME,
  REGISTERED_OFFICE,
  SUPPORT_EMAIL,
} from '@/lib/constants';
import { initials } from '@/lib/format';

export function SettingsView() {
  const router = useRouter();
  const { user, refreshProfile, logout } = useAuth();
  const { toast } = useToast();
  const [refreshing, setRefreshing] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  async function handleRefresh() {
    setRefreshing(true);
    try {
      await refreshProfile();
      toast({
        title: 'Profile refreshed',
        description: 'The latest identity and permission set was loaded from the Core API.',
        tone: 'success',
      });
    } catch (err) {
      toast({
        title: 'Profile could not be refreshed',
        description: err instanceof Error ? err.message : 'Please sign in again.',
        tone: 'error',
      });
    } finally {
      setRefreshing(false);
    }
  }

  async function handleSignOut() {
    setSigningOut(true);
    await logout();
    router.replace('/login');
  }

  const permissions =
    user?.permissions && user.permissions.length > 0 ? user.permissions.join(', ') : 'Not exposed';

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Workspace settings"
        title="Your finance workspace, configured."
        description="Identity, organisation and ledger policy for the active NASVEN Books session."
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => void handleRefresh()} loading={refreshing}>
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh profile
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => void handleSignOut()}
              loading={signingOut}
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </Button>
          </>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[1.05fr_0.95fr] xl:items-start">
        <div className="space-y-4">
          <Card className="p-5">
            <CardHeader
              title="Signed-in identity"
              description="Profile returned by the NASVEN Core authentication service."
              action={
                <span className="inline-flex items-center gap-1.5 rounded-full border border-paid/20 bg-paid/10 px-2 py-1 text-[9px] font-semibold uppercase tracking-[0.1em] text-paid">
                  <BadgeCheck className="h-2.5 w-2.5" />
                  Verified
                </span>
              }
            />
            <div className="mt-5 flex items-center gap-3">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-brass-400/25 bg-gradient-to-br from-brass-400/20 to-brass-500/5 text-sm font-semibold text-brass-200">
                {initials(user?.email?.split('@')[0] || 'NA')}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-slate-100">{user?.email ?? '—'}</p>
                <p className="mt-0.5 flex items-center gap-1.5 text-[10px] uppercase tracking-[0.12em] text-slate-600">
                  <ShieldCheck className="h-2.5 w-2.5 text-brass-400/60" />
                  {user?.role ?? 'Member'} · Active organisation
                </p>
              </div>
            </div>

            <dl className="mt-5 space-y-2.5 border-t border-white/[0.06] pt-4 text-[11px]">
              <SettingRow label="User ID" value={user?.userId ?? '—'} mono />
              <SettingRow label="Email" value={user?.email ?? '—'} />
              <SettingRow label="Role" value={user?.role ?? '—'} />
              <SettingRow label="Organisation ID" value={user?.orgId ?? '—'} mono />
              <SettingRow label="Permissions" value={permissions} />
            </dl>
          </Card>

          <Card className="p-5">
            <CardHeader
              title="Organisation"
              description="Statutory identity used on every invoice document."
              action={<Building2 className="h-4 w-4 text-slate-600" />}
            />
            <dl className="mt-4 space-y-2.5 text-[11px]">
              <SettingRow label="Legal name" value={LEGAL_NAME} />
              <SettingRow label="CIN" value={CIN} mono />
              <SettingRow label="Registered office" value={REGISTERED_OFFICE} multiline />
              <SettingRow label="Support" value={SUPPORT_EMAIL} />
              <SettingRow label="Currency" value="INR · Indian rupee" />
              <SettingRow label="GST rate" value={`${GST_RATE * 100}% · computed by the API`} />
            </dl>
          </Card>
        </div>

        <div className="space-y-4">
          <Card className="p-5">
            <CardHeader
              title="Core API connection"
              description="Live gateway used for authentication and every ledger operation."
              action={<Cpu className="h-4 w-4 text-slate-600" />}
            />
            <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
              <span className="text-[10px] uppercase tracking-[0.14em] text-slate-600">Status</span>
              <ApiStatus />
            </div>
            <dl className="mt-3 space-y-2.5 text-[11px]">
              <SettingRow label="Endpoint" value={apiBaseUrl()} mono breakAll />
              <SettingRow label="Authentication" value="Bearer access token + refresh rotation" />
              <SettingRow label="Isolation" value="Organisation-scoped queries" />
              <SettingRow label="Invoice source" value="Live Books API · no local mock data" />
            </dl>
            <p className="mt-4 border-t border-white/[0.06] pt-3 text-[10px] leading-relaxed text-slate-600">
              Click the status chip to re-check the gateway. Health checks run automatically every
              minute and never modify ledger records.
            </p>
          </Card>

          <Card className="p-5">
            <CardHeader
              title="Ledger policy"
              description="How this workspace preserves financial integrity."
              action={<Landmark className="h-4 w-4 text-slate-600" />}
            />
            <div className="mt-4 space-y-3">
              <PolicyItem
                icon={Landmark}
                title="GST computed server-side"
                description="The API calculates 18% GST against every line item and stores the resulting tax and grand total."
              />
              <PolicyItem
                icon={ShieldCheck}
                title="Soft-delete only"
                description="Removing an invoice preserves the row and records an audit timestamp. Nothing is physically erased."
              />
              <PolicyItem
                icon={BadgeCheck}
                title="Settlement is status-driven"
                description="PAID is the settlement signal. Payment timestamps are not exposed by the current invoice model."
              />
              <PolicyItem
                icon={UserRound}
                title="Session-bound access"
                description="Tokens are held in this browser and refreshed through the Core API. Signing out clears them locally."
              />
            </div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[9px] uppercase tracking-[0.18em] text-slate-600">Application</p>
                <p className="mt-0.5 text-xs text-slate-300">
                  {BRAND} {MODULE_NAME} · Finance OS
                </p>
              </div>
              <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2 py-1 font-mono text-[9px] text-slate-500">
                v2.0
              </span>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
