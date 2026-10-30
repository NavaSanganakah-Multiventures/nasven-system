'use client';

import React from 'react';
import { OverviewView } from '@/components/admin/views/overview-view';
import { PlansManagementView } from '@/components/admin/views/plans-management-view';
import { TenantsManagementView } from '@/components/admin/views/tenants-management-view';
import { SmtpManagementView } from '@/components/admin/views/smtp-management-view';
import { MigrationsAuditView } from '@/components/admin/views/migrations-audit-view';
import { VpsPortsView } from '@/components/admin/views/vps-ports-view';
import {
  AdminPlan,
  AdminTenant,
  AdminSmtpSettings,
  MigrationStatusData,
} from '@/lib/admin-api';

interface AdminViewsRouterProps {
  activeTab: string;
  plans: AdminPlan[];
  tenants: AdminTenant[];
  smtpSettings: AdminSmtpSettings | null;
  migrationsData: MigrationStatusData | null;
  token: string | null;
  onNavigateTab: (tab: string) => void;
  onCreatePlan: () => void;
  onEditPlan: (plan: AdminPlan) => void;
  onDeletePlan: (planId: string) => void;
  onAssignPlan: (tenant: AdminTenant) => void;
  onSaveSmtp: (data: any) => Promise<boolean>;
  onTriggerTestSmtp: () => void;
  onApplyPendingMigrations: () => Promise<boolean>;
  onRefreshData: () => void;
}

export function AdminViewsRouter({
  activeTab,
  plans,
  tenants,
  smtpSettings,
  migrationsData,
  onNavigateTab,
  onCreatePlan,
  onEditPlan,
  onDeletePlan,
  onAssignPlan,
  onSaveSmtp,
  onTriggerTestSmtp,
  onApplyPendingMigrations,
  onRefreshData,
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
    case 'plans':
      return (
        <PlansManagementView
          plans={plans}
          onCreatePlan={onCreatePlan}
          onEditPlan={onEditPlan}
          onDeletePlan={onDeletePlan}
        />
      );
    case 'tenants':
      return (
        <TenantsManagementView
          tenants={tenants}
          plans={plans}
          onAssignPlan={onAssignPlan}
        />
      );
    case 'smtp':
      return (
        <SmtpManagementView
          smtpSettings={smtpSettings}
          onSaveSmtp={onSaveSmtp}
          onTriggerTestPing={onTriggerTestSmtp}
        />
      );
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
    default:
      return null;
  }
}
