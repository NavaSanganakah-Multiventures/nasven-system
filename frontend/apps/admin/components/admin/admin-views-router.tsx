'use client';

import { OverviewView } from '@/components/admin/views/overview-view';
import { ProductsPricingView } from '@/components/admin/views/products-pricing-view';
import { PlansManagementView } from '@/components/admin/views/plans-management-view';
import { TenantsManagementView } from '@/components/admin/views/tenants-management-view';
import { SmtpManagementView } from '@/components/admin/views/smtp-management-view';
import { MigrationsAuditView } from '@/components/admin/views/migrations-audit-view';
import { VpsPortsView } from '@/components/admin/views/vps-ports-view';
import { HostingDomainsView } from '@/components/admin/views/hosting-domains-view';
import { VerificationQueueView } from '@/components/admin/views/verification-queue-view';
import { VedicOsView } from '@/components/admin/views/vedic-os-view';
import { VartalekhManagementView } from '@/components/admin/views/vartalekh-management-view';
import { ClientsView } from '@/components/admin/views/clients-view';
import { OAuthClientsView } from '@/components/admin/views/oauth-clients-view';
import { IntegrationsView } from '@/components/admin/views/integrations-view';
import { DisasterRecoveryView } from '@/components/admin/views/disaster-recovery-view';
import { JobsTelemetryView } from '@/components/admin/views/jobs-telemetry-view';
import { SecuritySessionsView } from '@/components/admin/views/security-sessions-view';
import {
  AdminPlan,
  AdminTenant,
  AdminSmtpSettings,
  MigrationStatusData,
  HostingDomain,
  HostingStatusData,
} from '@/lib/admin-api';

interface AdminViewsRouterProps {
  activeTab: string;
  plans: AdminPlan[];
  tenants: AdminTenant[];
  smtpSettings: AdminSmtpSettings | null;
  migrationsData: MigrationStatusData | null;
  hostingDomains: HostingDomain[];
  hostingStatus: HostingStatusData | null;
  token: string | null;
  adminEmail?: string;
  onNavigateTab: (tab: string) => void;
  onCreatePlan: () => void;
  onEditPlan: (plan: AdminPlan) => void;
  onDeletePlan: (planId: string) => void;
  onAssignPlan: (tenant: AdminTenant) => void;
  onSaveSmtp: (data: any) => Promise<boolean>;
  onTriggerTestSmtp: () => void;
  onApplyPendingMigrations: () => Promise<boolean>;
  onRefreshData: () => void;
  onAddHostingDomain: (data: { domain: string; targetPort: number; notes?: string; redirectTo?: string }) => Promise<boolean>;
  onToggleHostingDomain: (id: string, isEnabled: boolean) => Promise<boolean>;
  onDeleteHostingDomain: (id: string) => Promise<void>;
  onUploadHostingCert: (id: string, certPem: string, keyPem: string) => Promise<{ ok: boolean; message: string }>;
  onApplyHosting: () => Promise<{ ok: boolean; message: string }>;
  onPreviewHosting: () => Promise<string | null>;
  onCreateTenant: () => void;
  onVerificationChanged: () => void;
}

export function AdminViewsRouter({
  activeTab,
  plans,
  tenants,
  smtpSettings,
  migrationsData,
  hostingDomains,
  hostingStatus,
  token,
  adminEmail,
  onNavigateTab,
  onCreatePlan,
  onEditPlan,
  onDeletePlan,
  onAssignPlan,
  onSaveSmtp,
  onTriggerTestSmtp,
  onApplyPendingMigrations,
  onRefreshData,
  onAddHostingDomain,
  onToggleHostingDomain,
  onDeleteHostingDomain,
  onUploadHostingCert,
  onApplyHosting,
  onPreviewHosting,
  onCreateTenant,
  onVerificationChanged,
}: AdminViewsRouterProps) {
  switch (activeTab) {
    case 'overview':
      return (
        <OverviewView
          plans={plans}
          tenants={tenants}
          migrationsData={migrationsData}
          onNavigateTab={onNavigateTab}
        />
      );
    case 'vedic-os':
      return <VedicOsView token={token} />;
    case 'vartalekh':
      return <VartalekhManagementView token={token} />;
    case 'integrations':
      return <IntegrationsView token={token} />;
    case 'oauth-clients':
      return token ? <OAuthClientsView key={adminEmail} token={token} /> : null;
    case 'verification':
      return <VerificationQueueView token={token || ''} onChanged={onVerificationChanged} />;
    case 'plans':
      return (
        <PlansManagementView
          plans={plans}
          token={token}
          onCreatePlan={onCreatePlan}
          onEditPlan={onEditPlan}
          onDeletePlan={onDeletePlan}
        />
      );
    case 'products':
      return token ? <ProductsPricingView key={adminEmail} token={token} /> : null;
    case 'clients':
      return <ClientsView token={token} />;
    case 'tenants':
      return (
        <TenantsManagementView
          tenants={tenants}
          plans={plans}
          token={token}
          onAssignPlan={onAssignPlan}
          onCreateTenant={onCreateTenant}
          onRefresh={onRefreshData}
        />
      );
    case 'disaster-recovery':
      return <DisasterRecoveryView token={token} />;
    case 'jobs-telemetry':
      return <JobsTelemetryView token={token} />;
    case 'smtp':
      return (
        <SmtpManagementView
          smtpSettings={smtpSettings}
          onSaveSmtp={onSaveSmtp}
          onTriggerTestPing={onTriggerTestSmtp}
        />
      );
    case 'security-sessions':
      return <SecuritySessionsView token={token} adminEmail={adminEmail || 'dheetantra@nasven.com'} />;
    case 'migrations':
      return (
        <MigrationsAuditView
          migrationsData={migrationsData}
          onApplyPending={onApplyPendingMigrations}
          onRefresh={onRefreshData}
        />
      );
    case 'vps-ports':
      return <VpsPortsView />;
    case 'hosting':
      return (
        <HostingDomainsView
          domains={hostingDomains}
          hostingStatus={hostingStatus}
          onAddDomain={onAddHostingDomain}
          onToggleDomain={onToggleHostingDomain}
          onDeleteDomain={onDeleteHostingDomain}
          onUploadCert={onUploadHostingCert}
          onApply={onApplyHosting}
          onPreview={onPreviewHosting}
        />
      );
    default:
      return null;
  }
}
