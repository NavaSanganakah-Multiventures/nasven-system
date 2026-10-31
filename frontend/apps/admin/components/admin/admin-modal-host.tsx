'use client';

import React from 'react';
import { CreatePlanModal } from '@/components/admin/modals/create-plan-modal';
import { EditPlanModal } from '@/components/admin/modals/edit-plan-modal';
import { AssignPlanModal } from '@/components/admin/modals/assign-plan-modal';
import { TestSmtpModal } from '@/components/admin/modals/test-smtp-modal';
import { CreateTenantModal } from '@/components/admin/modals/create-tenant-modal';
import { AdminPlan, AdminTenant } from '@/lib/admin-api';

interface AdminModalHostProps {
  isCreatePlanOpen: boolean;
  onCloseCreatePlan: () => void;
  onCreatePlan: (data: any) => Promise<boolean>;
  editingPlan: AdminPlan | null;
  onCloseEditPlan: () => void;
  onUpdatePlan: (planId: string, data: any) => Promise<boolean>;
  assigningTenant: AdminTenant | null;
  plans: AdminPlan[];
  onCloseAssignTenant: () => void;
  onAssignPlan: (orgId: string, planId: string, billingCycle: string) => Promise<boolean>;
  isTestSmtpOpen: boolean;
  token: string | null;
  onCloseTestSmtp: () => void;
  isCreateTenantOpen: boolean;
  onCloseCreateTenant: () => void;
  onCreateTenant: (payload: any) => Promise<boolean>;
}

export function AdminModalHost({
  isCreatePlanOpen,
  onCloseCreatePlan,
  onCreatePlan,
  editingPlan,
  onCloseEditPlan,
  onUpdatePlan,
  assigningTenant,
  plans,
  onCloseAssignTenant,
  onAssignPlan,
  isTestSmtpOpen,
  token,
  onCloseTestSmtp,
  isCreateTenantOpen,
  onCloseCreateTenant,
  onCreateTenant,
}: AdminModalHostProps) {
  return (
    <>
      <CreatePlanModal
        isOpen={isCreatePlanOpen}
        onClose={onCloseCreatePlan}
        onSubmit={onCreatePlan}
      />
      <EditPlanModal
        key={editingPlan?.plan_id ? `edit-plan-${editingPlan.plan_id}` : 'modal-edit-plan-idle'}
        plan={editingPlan}
        isOpen={Boolean(editingPlan)}
        onClose={onCloseEditPlan}
        onSubmit={onUpdatePlan}
      />
      <AssignPlanModal
        key={assigningTenant?.id ? `assign-plan-${assigningTenant.id}` : 'modal-assign-plan-idle'}
        tenant={assigningTenant}
        plans={plans}
        isOpen={Boolean(assigningTenant)}
        onClose={onCloseAssignTenant}
        onSubmit={onAssignPlan}
      />
      <TestSmtpModal
        isOpen={isTestSmtpOpen}
        token={token || ''}
        onClose={onCloseTestSmtp}
      />
      {isCreateTenantOpen && token && (
        <CreateTenantModal
          onClose={onCloseCreateTenant}
          onCreated={() => {
            onCloseCreateTenant();
          }}
          token={token}
          createTenant={async (_token, payload) => {
            const ok = await onCreateTenant(payload);
            return { success: ok, message: ok ? '' : 'संस्था निर्माण विफल।' };
          }}
        />
      )}
    </>
  );
}
