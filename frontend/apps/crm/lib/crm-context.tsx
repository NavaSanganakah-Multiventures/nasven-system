'use client';

import React, { createContext, useContext, useEffect, useState, useMemo } from 'react';
import { Contact, CreateContactInput, LeadStatus, UpdateContactInput, AiAnalysisResult } from './types';
import { apiClient } from './api-client';

interface CrmContextType {
  contacts: Contact[];
  isLoading: boolean;
  activeTab: 'dashboard' | 'pipeline' | 'contacts' | 'reports';
  setActiveTab: (tab: 'dashboard' | 'pipeline' | 'contacts' | 'reports') => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  statusFilter: LeadStatus | 'ALL';
  setStatusFilter: (s: LeadStatus | 'ALL') => void;
  cityFilter: string;
  setCityFilter: (c: string) => void;
  activeContact: Contact | null;
  setActiveContact: (c: Contact | null) => void;
  isCreateModalOpen: boolean;
  setIsCreateModalOpen: (b: boolean) => void;
  editingContact: Contact | null;
  setEditingContact: (c: Contact | null) => void;
  deletingContact: Contact | null;
  setDeletingContact: (c: Contact | null) => void;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  createContact: (input: CreateContactInput) => Promise<Contact>;
  updateContactStatus: (id: string, newStatus: LeadStatus) => Promise<void>;
  updateContact: (id: string, input: UpdateContactInput) => Promise<Contact>;
  deleteContact: (id: string) => Promise<void>;
  runAiAnalysis: (contact: Contact) => Promise<AiAnalysisResult>;
  exportCsv: () => void;
  stats: {
    total: number;
    new: number;
    contacted: number;
    qualified: number;
    proposalSent: number;
    converted: number;
    lost: number;
    conversionRate: number;
    aiAnalyzedCount: number;
    hotLeadsCount: number;
  };
}

const CrmContext = createContext<CrmContextType | undefined>(undefined);

export function CrmProvider({ children }: { children: React.ReactNode }) {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'pipeline' | 'contacts' | 'reports'>('dashboard');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<LeadStatus | 'ALL'>('ALL');
  const [cityFilter, setCityFilter] = useState<string>('ALL');
  const [activeContact, setActiveContact] = useState<Contact | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState<boolean>(false);
  const [editingContact, setEditingContact] = useState<Contact | null>(null);
  const [deletingContact, setDeletingContact] = useState<Contact | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  useEffect(() => {
    let isMounted = true;
    apiClient
      .listContacts(100, 0)
      .then((res) => {
        if (isMounted) {
          setContacts(res.contacts);
          setIsLoading(false);
        }
      })
      .catch(() => {
        if (isMounted) {
          showToast('Failed to load contacts from VPS');
          setIsLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const createContact = async (input: CreateContactInput): Promise<Contact> => {
    const created = await apiClient.createContact(input);
    setContacts((prev) => [created, ...prev]);
    showToast(`Lead created: ${created.first_name} ${created.last_name}`);
    return created;
  };

  const updateContactStatus = async (id: string, newStatus: LeadStatus) => {
    // Optimistic update
    const previous = [...contacts];
    setContacts((prev) =>
      prev.map((c) => (c.id === id ? { ...c, lead_status: newStatus, updated_at: new Date().toISOString() } : c))
    );

    try {
      await apiClient.updateContact(id, { leadStatus: newStatus });
      showToast(`Status updated to ${newStatus}`);
    } catch {
      setContacts(previous);
      showToast('Failed to update lead status');
    }
  };

  const updateContact = async (id: string, input: UpdateContactInput): Promise<Contact> => {
    const updated = await apiClient.updateContact(id, input);
    setContacts((prev) => prev.map((c) => (c.id === id ? updated : c)));
    if (activeContact?.id === id) {
      setActiveContact(updated);
    }
    showToast(`Lead details updated for ${updated.first_name}`);
    return updated;
  };

  const deleteContact = async (id: string) => {
    await apiClient.deleteContact(id);
    setContacts((prev) => prev.filter((c) => c.id !== id));
    if (activeContact?.id === id) setActiveContact(null);
    showToast('Lead removed from CRM');
  };

  const runAiAnalysis = async (contact: Contact): Promise<AiAnalysisResult> => {
    const leadText = `${contact.custom_fields.institutionName || ''} in ${contact.custom_fields.city || ''}. Contact: ${contact.first_name} ${contact.last_name}.`;
    const notes = `${contact.custom_fields.notes || ''}`;
    const result = await apiClient.analyzeLead(leadText, notes);

    // Save score and tier into contact
    await updateContact(contact.id, {
      customFields: {
        ...contact.custom_fields,
        leadScore: result.leadScore,
        qualityTier: result.qualityTier,
        recommendedNextStep: result.recommendedNextStep,
      },
    });

    showToast(`AI Analysis complete: Score ${result.leadScore}/100 (${result.qualityTier})`);
    return result;
  };

  const exportCsv = () => {
    if (contacts.length === 0) {
      showToast('No contacts to export');
      return;
    }

    const headers = [
      'ID',
      'First Name',
      'Last Name',
      'Email',
      'Phone',
      'Status',
      'Institution',
      'City',
      'Source',
      'Lead Score',
      'Quality Tier',
      'Created At',
    ];

    const rows = contacts.map((c) => [
      c.id,
      `"${c.first_name}"`,
      `"${c.last_name}"`,
      `"${c.email}"`,
      `"${c.phone}"`,
      `"${c.lead_status}"`,
      `"${c.custom_fields.institutionName || ''}"`,
      `"${c.custom_fields.city || ''}"`,
      `"${c.custom_fields.source || ''}"`,
      c.custom_fields.leadScore ?? '',
      c.custom_fields.qualityTier ?? '',
      `"${c.created_at}"`,
    ]);

    const csvContent = [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `nasven_crm_leads_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Exported CSV report successfully');
  };

  const stats = useMemo(() => {
    const total = contacts.length;
    const newCount = contacts.filter((c) => c.lead_status === 'NEW').length;
    const contacted = contacts.filter((c) => c.lead_status === 'CONTACTED').length;
    const qualified = contacts.filter((c) => c.lead_status === 'QUALIFIED').length;
    const proposalSent = contacts.filter((c) => c.lead_status === 'PROPOSAL_SENT').length;
    const converted = contacts.filter((c) => c.lead_status === 'CONVERTED').length;
    const lost = contacts.filter((c) => c.lead_status === 'LOST').length;
    const conversionRate = total > 0 ? Math.round((converted / total) * 100) : 0;
    const aiAnalyzedCount = contacts.filter((c) => c.custom_fields.leadScore !== undefined).length;
    const hotLeadsCount = contacts.filter((c) => c.custom_fields.qualityTier === 'HOT' || (c.custom_fields.leadScore || 0) >= 80).length;

    return {
      total,
      new: newCount,
      contacted,
      qualified,
      proposalSent,
      converted,
      lost,
      conversionRate,
      aiAnalyzedCount,
      hotLeadsCount,
    };
  }, [contacts]);

  return (
    <CrmContext.Provider
      value={{
        contacts,
        isLoading,
        activeTab,
        setActiveTab,
        searchQuery,
        setSearchQuery,
        statusFilter,
        setStatusFilter,
        cityFilter,
        setCityFilter,
        activeContact,
        setActiveContact,
        isCreateModalOpen,
        setIsCreateModalOpen,
        editingContact,
        setEditingContact,
        deletingContact,
        setDeletingContact,
        toastMessage,
        showToast,
        createContact,
        updateContactStatus,
        updateContact,
        deleteContact,
        runAiAnalysis,
        exportCsv,
        stats,
      }}
    >
      {children}
    </CrmContext.Provider>
  );
}

export function useCrm() {
  const context = useContext(CrmContext);
  if (!context) {
    throw new Error('useCrm must be used within a CrmProvider');
  }
  return context;
}
