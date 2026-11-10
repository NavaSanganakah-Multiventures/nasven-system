'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { AdminTopbar } from '@/components/admin/admin-topbar';
import { AdminSidebar } from '@/components/admin/admin-sidebar';
import { AdminLoginModal } from '@/components/admin/admin-login-modal';
import { AdminViewsRouter } from '@/components/admin/admin-views-router';
import { AdminModalHost } from '@/components/admin/admin-modal-host';
import {
  adminApi,
  AdminPlan,
  AdminTenant,
  AdminSmtpSettings,
  MigrationStatusData,
  HostingDomain,
  HostingStatusData,
} from '@/lib/admin-api';
import { useAdminSession, verifyAdminSession } from '@/lib/use-admin-session';
import { refreshAdminToken } from '@/lib/admin-api';

export default function AdminPage() {
  const { isMounted, token, adminUser, login, logout } = useAdminSession();
  const [activeTab, setActiveTab] = useState<string>('overview');

  // Core Data
  const [plans, setPlans] = useState<AdminPlan[]>([]);
  const [tenants, setTenants] = useState<AdminTenant[]>([]);
  const [smtpSettings, setSmtpSettings] = useState<AdminSmtpSettings | null>(null);
  const [migrationsData, setMigrationsData] = useState<MigrationStatusData | null>(null);
  const [hostingDomains, setHostingDomains] = useState<HostingDomain[]>([]);
  const [hostingStatus, setHostingStatus] = useState<HostingStatusData | null>(null);

  // Modals
  const [isCreatePlanOpen, setIsCreatePlanOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<AdminPlan | null>(null);
  const [assigningTenant, setAssigningTenant] = useState<AdminTenant | null>(null);
  const [isTestSmtpOpen, setIsTestSmtpOpen] = useState(false);
  const [isCreateTenantOpen, setIsCreateTenantOpen] = useState(false);

  // Session bootstrap (review H3/L4): after a reload there is no token in JS
  // storage — re-mint one from the HttpOnly refresh cookie, then confirm with
  // the server that this account really is a superadmin.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (token) return;
      const fresh = await refreshAdminToken();
      if (!fresh || cancelled) return;
      await verifyAdminSession();
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMounted, token]);

  const loadAllData = useCallback(async (authToken: string) => {
    try {
      const [plansRes, tenantsRes, smtpRes, migRes, hostingRes, hostingStatusRes] = await Promise.all([
        adminApi.listPlans(authToken),
        adminApi.listTenants(authToken),
        adminApi.getSmtpSettings(authToken),
        adminApi.getMigrations(authToken),
        adminApi.listHostingDomains(authToken),
        adminApi.getHostingStatus(authToken),
      ]);

      if (plansRes.success && plansRes.data?.plans) setPlans(plansRes.data.plans);
      if (tenantsRes.success && tenantsRes.data?.tenants) setTenants(tenantsRes.data.tenants);
      if (smtpRes.success && smtpRes.data) setSmtpSettings(smtpRes.data);
      if (migRes.success && migRes.data) setMigrationsData(migRes.data);
      if (hostingRes.success && hostingRes.data?.domains) setHostingDomains(hostingRes.data.domains);
      if (hostingStatusRes.success && hostingStatusRes.data) setHostingStatus(hostingStatusRes.data);
    } catch (err) {
      console.error('[NASVEN-ADMIN] Failed to load telemetry:', err);
    }
  }, []);

  useEffect(() => {
    let ignore = false;
    if (!token) return;

    Promise.all([
      adminApi.listPlans(token),
      adminApi.listTenants(token),
      adminApi.getSmtpSettings(token),
      adminApi.getMigrations(token),
      adminApi.listHostingDomains(token),
      adminApi.getHostingStatus(token),
    ]).then(([plansRes, tenantsRes, smtpRes, migRes, hostingRes, hostingStatusRes]) => {
      if (ignore) return;
      if (plansRes.success && plansRes.data?.plans) setPlans(plansRes.data.plans);
      if (tenantsRes.success && tenantsRes.data?.tenants) setTenants(tenantsRes.data.tenants);
      if (smtpRes.success && smtpRes.data) setSmtpSettings(smtpRes.data);
      if (migRes.success && migRes.data) setMigrationsData(migRes.data);
      if (hostingRes.success && hostingRes.data?.domains) setHostingDomains(hostingRes.data.domains);
      if (hostingStatusRes.success && hostingStatusRes.data) setHostingStatus(hostingStatusRes.data);
    }).catch((err) => {
      if (!ignore) console.error('[NASVEN-ADMIN] Sync error:', err);
    });

    return () => {
      ignore = true;
    };
  }, [token]);

  const handleLoginSuccess = (authToken: string, user: any, refreshToken?: string) => {
    login(authToken, user, refreshToken);
    loadAllData(authToken);
  };

  const handleLogout = () => {
    logout();
  };

  const handleCreatePlan = async (data: any) => {
    if (!token) return false;
    const res = await adminApi.createPlan(token, data);
    if (res.success) {
      await loadAllData(token);
      return true;
    }
    return false;
  };

  const handleUpdatePlan = async (planId: string, data: any) => {
    if (!token) return false;
    const res = await adminApi.updatePlan(token, planId, data);
    if (res.success) {
      await loadAllData(token);
      return true;
    }
    return false;
  };

  const handleDeletePlan = async (planId: string) => {
    if (!token) return;
    if (!confirm('क्या आप निश्चित रूप से इस योजना को निष्क्रिय करना चाहते हैं?')) return;
    const res = await adminApi.deletePlan(token, planId);
    if (res.success) await loadAllData(token);
  };

  const handleAssignPlan = async (orgId: string, planId: string, billingCycle: string) => {
    if (!token) return false;
    const res = await adminApi.assignPlan(token, { orgId, planId, billingCycle });
    if (res.success) {
      await loadAllData(token);
      return true;
    }
    return false;
  };

  const handleCreateTenant = async (payload: any) => {
    if (!token) return false;
    const res = await adminApi.createTenant(token, payload);
    if (res.success) {
      await loadAllData(token);
      return true;
    }
    alert(res.message || res.error?.message || 'संस्था निर्माण विफल।');
    return false;
  };

  const handleSaveSmtp = async (data: any) => {
    if (!token) return false;
    const res = await adminApi.saveSmtpSettings(token, data);
    if (res.success) {
      await loadAllData(token);
      return true;
    }
    return false;
  };

  const handleApplyPendingMigrations = async () => {
    if (!token) return false;
    const res = await adminApi.applyMigrations(token);
    if (res.success) {
      const migRes = await adminApi.getMigrations(token);
      if (migRes.success && migRes.data) setMigrationsData(migRes.data);
      return true;
    }
    return false;
  };

  // --- Sovereign Hosting Panel handlers ---

  const reloadHosting = async () => {
    if (!token) return;
    const [domRes, stRes] = await Promise.all([
      adminApi.listHostingDomains(token),
      adminApi.getHostingStatus(token),
    ]);
    if (domRes.success && domRes.data?.domains) setHostingDomains(domRes.data.domains);
    if (stRes.success && stRes.data) setHostingStatus(stRes.data);
  };

  const handleAddHostingDomain = async (data: { domain: string; targetPort: number; notes?: string; redirectTo?: string }) => {
    if (!token) return false;
    const res = await adminApi.addHostingDomain(token, data);
    if (res.success) {
      await reloadHosting();
      return true;
    }
    return false;
  };

  const handleToggleHostingDomain = async (id: string, isEnabled: boolean) => {
    if (!token) return false;
    const res = await adminApi.updateHostingDomain(token, id, { isEnabled });
    if (res.success) await reloadHosting();
    return Boolean(res.success);
  };

  const handleDeleteHostingDomain = async (id: string) => {
    if (!token) return;
    if (!confirm('क्या आप इस डोमेन को हटाना चाहते हैं?')) return;
    const res = await adminApi.deleteHostingDomain(token, id);
    if (res.success) await reloadHosting();
  };

  const handleUploadHostingCert = async (id: string, certPem: string, keyPem: string) => {
    if (!token) return { ok: false, message: 'Login आवश्यक है।' };
    const res = await adminApi.uploadHostingCertificate(token, id, certPem, keyPem);
    if (res.success) await reloadHosting();
    return { ok: Boolean(res.success), message: res.message || res.error?.message || 'त्रुटि' };
  };

  const handleApplyHosting = async () => {
    if (!token) return { ok: false, message: 'Login आवश्यक है।' };
    const res = await adminApi.applyHostingConfig(token);
    if (res.success) await reloadHosting();
    return { ok: Boolean(res.success), message: res.message || res.error?.message || 'त्रुटि' };
  };

  const handlePreviewHosting = async () => {
    if (!token) return null;
    const res = await adminApi.getHostingCaddyfile(token);
    return res.success && res.data?.caddyfile ? res.data.caddyfile : null;
  };


  if (!isMounted) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-[#060913] text-slate-400">
        <div className="flex flex-col items-center gap-3">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-amber-500 border-t-transparent" />
          <span className="text-xs font-mono tracking-widest uppercase text-slate-400">
            NASVEN Sovereign Console
          </span>
        </div>
      </div>
    );
  }

  if (!token) {
    return <AdminLoginModal onSuccess={handleLoginSuccess} />;
  }

  return (
    <div className="flex h-screen w-full bg-[#060913] text-slate-100 overflow-hidden font-sans selection:bg-amber-500 selection:text-slate-950">
      <AdminSidebar activeTab={activeTab} onTabChange={setActiveTab} />

      <div className="flex flex-col flex-1 h-screen overflow-hidden">
        <AdminTopbar
          activeTab={activeTab}
          adminName={adminUser?.fullName || 'Acharya Pandit Dheerendra Tripathi'}
          adminEmail={adminUser?.email || 'dheetantra@nasven.com'}
          token={token}
          onLogout={handleLogout}
        />

        <main className="flex-1 overflow-y-auto p-6">
          <div className="max-w-7xl mx-auto pb-12">
            <AdminViewsRouter
              activeTab={activeTab}
              plans={plans}
              tenants={tenants}
              smtpSettings={smtpSettings}
              migrationsData={migrationsData}
              hostingDomains={hostingDomains}
              hostingStatus={hostingStatus}
              token={token}
              adminEmail={adminUser?.email || 'dheetantra@nasven.com'}
              onNavigateTab={setActiveTab}
              onCreatePlan={() => setIsCreatePlanOpen(true)}
              onEditPlan={(plan) => setEditingPlan(plan)}
              onDeletePlan={handleDeletePlan}
              onAssignPlan={(tenant) => setAssigningTenant(tenant)}
              onSaveSmtp={handleSaveSmtp}
              onTriggerTestSmtp={() => setIsTestSmtpOpen(true)}
              onApplyPendingMigrations={handleApplyPendingMigrations}
              onRefreshData={() => loadAllData(token)}
              onAddHostingDomain={handleAddHostingDomain}
              onToggleHostingDomain={handleToggleHostingDomain}
              onDeleteHostingDomain={handleDeleteHostingDomain}
              onUploadHostingCert={handleUploadHostingCert}
              onApplyHosting={handleApplyHosting}
              onPreviewHosting={handlePreviewHosting}
              onCreateTenant={() => setIsCreateTenantOpen(true)}
              onVerificationChanged={() => loadAllData(token)}
            />
          </div>
        </main>
      </div>

      <AdminModalHost
        isCreatePlanOpen={isCreatePlanOpen}
        onCloseCreatePlan={() => setIsCreatePlanOpen(false)}
        onCreatePlan={handleCreatePlan}
        editingPlan={editingPlan}
        onCloseEditPlan={() => setEditingPlan(null)}
        onUpdatePlan={handleUpdatePlan}
        assigningTenant={assigningTenant}
        plans={plans}
        onCloseAssignTenant={() => setAssigningTenant(null)}
        onAssignPlan={handleAssignPlan}
        isTestSmtpOpen={isTestSmtpOpen}
        token={token}
        onCloseTestSmtp={() => setIsTestSmtpOpen(false)}
        isCreateTenantOpen={isCreateTenantOpen}
        onCloseCreateTenant={() => setIsCreateTenantOpen(false)}
        onCreateTenant={handleCreateTenant}
      />
    </div>
  );
}
