'use client';

import React from 'react';
import { AuthProvider, useAuth } from '@/lib/auth-context';
import { CrmProvider, useCrm } from '@/lib/crm-context';
import { Sidebar } from '@/components/sidebar';
import { TopBar } from '@/components/top-bar';
import { DashboardView } from '@/components/views/dashboard-view';
import { PipelineView } from '@/components/views/pipeline-view';
import { ContactsView } from '@/components/views/contacts-view';
import { ReportsView } from '@/components/views/reports-view';
import { DeskView } from '@/components/views/desk-view';
import { LoginView } from '@/components/views/login-view';
import { CreateContactModal } from '@/components/modals/create-contact-modal';
import { CreateDealModal } from '@/components/modals/create-deal-modal';
import { EditContactModal } from '@/components/modals/edit-contact-modal';
import { EditDealModal } from '@/components/modals/edit-deal-modal';
import { ImportContactsModal } from '@/components/modals/import-contacts-modal';
import { DeleteConfirmDialog } from '@/components/modals/delete-confirm-dialog';
import { ContactDetailDrawer } from '@/components/drawers/contact-detail-drawer';
import { Toast } from '@/components/toast';

function MainAppContent() {
  const { isAuthenticated, isLoading } = useAuth();
  const { activeTab } = useCrm();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-neutral-950 text-neutral-400 font-mono text-xs">
        Connecting to NASVEN Central VPS Gateway...
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginView />;
  }

  return (
    <div className="flex h-screen w-full overflow-hidden bg-neutral-100 dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100">
      {/* Enterprise Sidebar */}
      <Sidebar />

      {/* Main Content Area */}
      <div className="flex flex-col flex-1 h-screen overflow-hidden">
        {/* Top Header Bar */}
        <TopBar />

        {/* Viewport Content */}
        <main className="flex-1 overflow-y-auto p-6">
          <div className="max-w-7xl mx-auto pb-10">
            {activeTab === 'dashboard' && <DashboardView />}
            {activeTab === 'pipeline' && <PipelineView />}
            {activeTab === 'contacts' && <ContactsView />}
            {activeTab === 'desk' && <DeskView />}
            {activeTab === 'reports' && <ReportsView />}
          </div>
        </main>
      </div>

      {/* Modals & Slide-out Drawers */}
      <CreateContactModal />
      <CreateDealModal />
      <EditContactModal />
      <EditDealModal />
      <ImportContactsModal />
      <DeleteConfirmDialog />
      <ContactDetailDrawer />
      <Toast />
    </div>
  );
}

export default function Page() {
  return (
    <AuthProvider>
      <CrmProvider>
        <MainAppContent />
      </CrmProvider>
    </AuthProvider>
  );
}
