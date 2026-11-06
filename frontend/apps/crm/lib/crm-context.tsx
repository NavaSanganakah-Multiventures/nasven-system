'use client';

import React, { createContext, useContext, useEffect, useState, useMemo, useCallback } from 'react';
import {
  Contact,
  CreateContactInput,
  LeadStatus,
  UpdateContactInput,
  AiAnalysisResult,
  Deal,
  CreateDealInput,
  DealStage,
  PipelineSummary,
  DeskTicket,
  CreateTicketInput,
  TicketStatus,
} from './types';
import { apiClient } from './api-client';

interface CrmContextType {
  contacts: Contact[];
  deals: Deal[];
  dealSummary: PipelineSummary | null;
  tickets: DeskTicket[];
  isLoading: boolean;
  activeTab: 'dashboard' | 'pipeline' | 'contacts' | 'reports' | 'desk';
  setActiveTab: (tab: 'dashboard' | 'pipeline' | 'contacts' | 'reports' | 'desk') => void;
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
  isCreateDealModalOpen: boolean;
  setIsCreateDealModalOpen: (b: boolean) => void;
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
  createDeal: (input: CreateDealInput) => Promise<Deal>;
  updateDealStage: (id: string, newStage: DealStage) => Promise<void>;
  deleteDeal: (id: string) => Promise<void>;
  refreshDeals: () => Promise<void>;
  createTicket: (input: CreateTicketInput) => Promise<DeskTicket>;
  updateTicketStatus: (id: string, status: TicketStatus, assignedTo?: string) => Promise<void>;
  escalateTicket: (id: string) => Promise<void>;
  refreshTickets: () => Promise<void>;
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
    totalDeals: number;
    totalPipelineValue: number;
    openTickets: number;
    breachedTickets: number;
  };
}

const CrmContext = createContext<CrmContextType | undefined>(undefined);

export function CrmProvider({ children }: { children: React.ReactNode }) {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [dealSummary, setDealSummary] = useState<PipelineSummary | null>(null);
  const [tickets, setTickets] = useState<DeskTicket[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'pipeline' | 'contacts' | 'reports' | 'desk'>('dashboard');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<LeadStatus | 'ALL'>('ALL');
  const [cityFilter, setCityFilter] = useState<string>('ALL');
  const [activeContact, setActiveContact] = useState<Contact | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState<boolean>(false);
  const [isCreateDealModalOpen, setIsCreateDealModalOpen] = useState<boolean>(false);
  const [editingContact, setEditingContact] = useState<Contact | null>(null);
  const [deletingContact, setDeletingContact] = useState<Contact | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3500);
  }, []);

  const refreshDeals = useCallback(async () => {
    try {
      const [dealsRes, summaryRes] = await Promise.all([
        apiClient.listDeals(),
        apiClient.getDealSummary(),
      ]);
      setDeals(dealsRes.deals);
      setDealSummary(summaryRes);
    } catch {
      showToast('Deals sync offline (using sandbox)');
    }
  }, [showToast]);

  const refreshTickets = useCallback(async () => {
    try {
      const ticketsRes = await apiClient.listTickets();
      setTickets(ticketsRes.tickets);
    } catch {
      showToast('Desk sync offline (using sandbox)');
    }
  }, [showToast]);

  useEffect(() => {
    let isMounted = true;
    Promise.all([
      apiClient.listContacts(100, 0),
      apiClient.listDeals().catch(() => ({ total: 0, deals: [] })),
      apiClient.getDealSummary().catch(() => null),
      apiClient.listTickets().catch(() => ({ total: 0, tickets: [] })),
    ])
      .then(([contactsRes, dealsRes, summaryRes, ticketsRes]) => {
        if (isMounted) {
          setContacts(contactsRes.contacts);
          setDeals(dealsRes.deals);
          setDealSummary(summaryRes);
          setTickets(ticketsRes.tickets);
          setIsLoading(false);
        }
      })
      .catch(() => {
        if (isMounted) {
          showToast('Failed to load data from VPS');
          setIsLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [showToast]);

  const createContact = async (input: CreateContactInput): Promise<Contact> => {
    const created = await apiClient.createContact(input);
    setContacts((prev) => [created, ...prev]);
    showToast(`Lead created: ${created.first_name} ${created.last_name}`);
    return created;
  };

  const updateContactStatus = async (id: string, newStatus: LeadStatus) => {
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
    showToast(`Lead updated: ${updated.first_name}`);
    return updated;
  };

  const deleteContact = async (id: string): Promise<void> => {
    await apiClient.deleteContact(id);
    setContacts((prev) => prev.filter((c) => c.id !== id));
    if (activeContact?.id === id) setActiveContact(null);
    showToast('Contact deleted successfully');
  };

  const runAiAnalysis = async (contact: Contact): Promise<AiAnalysisResult> => {
    const text = `${contact.first_name} ${contact.last_name} ${contact.custom_fields.notes || ''} ${contact.custom_fields.institutionName || ''}`;
    const result = await apiClient.analyzeLead(text, contact.custom_fields.notes);
    await updateContact(contact.id, {
      customFields: {
        ...contact.custom_fields,
        leadScore: result.leadScore,
        qualityTier: result.qualityTier,
      },
    });
    showToast(`AI Analysis Complete: Score ${result.leadScore} (${result.qualityTier})`);
    return result;
  };

  const exportCsv = () => {
    const headers = ['First Name', 'Last Name', 'Email', 'Phone', 'Status', 'City', 'Institution'];
    const rows = contacts.map((c) => [
      c.first_name,
      c.last_name,
      c.email,
      c.phone,
      c.lead_status,
      c.custom_fields.city || '',
      c.custom_fields.institutionName || '',
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `nasven_contacts_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Contacts CSV exported successfully');
  };

  // Deals operations
  const createDeal = async (input: CreateDealInput): Promise<Deal> => {
    const created = await apiClient.createDeal(input);
    setDeals((prev) => [created, ...prev]);
    showToast(`Deal created: ${created.title}`);
    refreshDeals();
    return created;
  };

  const updateDealStage = async (id: string, newStage: DealStage) => {
    const previous = [...deals];
    setDeals((prev) =>
      prev.map((d) => (d.id === id ? { ...d, pipeline_stage: newStage, updated_at: new Date().toISOString() } : d))
    );

    try {
      await apiClient.updateDealStage(id, newStage);
      showToast(`Deal stage updated to ${newStage}`);
      refreshDeals();
    } catch {
      setDeals(previous);
      showToast('Failed to update deal stage');
    }
  };

  const deleteDeal = async (id: string): Promise<void> => {
    await apiClient.deleteDeal(id);
    setDeals((prev) => prev.filter((d) => d.id !== id));
    showToast('Deal removed successfully');
    refreshDeals();
  };

  // Desk operations
  const createTicket = async (input: CreateTicketInput): Promise<DeskTicket> => {
    const created = await apiClient.createTicket(input);
    setTickets((prev) => [created, ...prev]);
    showToast(`Support Ticket #${created.id.slice(0, 8)} created`);
    return created;
  };

  const updateTicketStatus = async (id: string, status: TicketStatus, assignedTo?: string) => {
    const updated = await apiClient.updateTicketStatus(id, status, assignedTo);
    setTickets((prev) => prev.map((t) => (t.id === id ? updated : t)));
    showToast(`Ticket status updated to ${status}`);
  };

  const escalateTicket = async (id: string) => {
    const escalated = await apiClient.escalateTicket(id);
    setTickets((prev) => prev.map((t) => (t.id === id ? escalated : t)));
    showToast(`Ticket #${id.slice(0, 8)} ESCALATED to ${escalated.priority}!`);
  };

  const stats = useMemo(() => {
    const total = contacts.length;
    let n = 0, c = 0, q = 0, p = 0, cv = 0, l = 0, ai = 0, hot = 0;

    for (const item of contacts) {
      if (item.lead_status === 'NEW') n++;
      else if (item.lead_status === 'CONTACTED') c++;
      else if (item.lead_status === 'QUALIFIED') q++;
      else if (item.lead_status === 'PROPOSAL_SENT') p++;
      else if (item.lead_status === 'CONVERTED') cv++;
      else if (item.lead_status === 'LOST') l++;

      if (item.custom_fields.leadScore !== undefined) ai++;
      if (item.custom_fields.qualityTier === 'HOT' || (item.custom_fields.leadScore && item.custom_fields.leadScore >= 80)) hot++;
    }

    const conversionRate = total > 0 ? Math.round((cv / total) * 100) : 0;
    const totalDeals = deals.length;
    const totalPipelineValue = deals.reduce((acc, curr) => acc + Number(curr.amount || 0), 0);
    const openTickets = tickets.filter((t) => t.status === 'OPEN' || t.status === 'IN_PROGRESS').length;
    const breachedTickets = tickets.filter((t) => t.sla?.isBreached).length;

    return {
      total,
      new: n,
      contacted: c,
      qualified: q,
      proposalSent: p,
      converted: cv,
      lost: l,
      conversionRate,
      aiAnalyzedCount: ai,
      hotLeadsCount: hot,
      totalDeals,
      totalPipelineValue,
      openTickets,
      breachedTickets,
    };
  }, [contacts, deals, tickets]);

  return (
    <CrmContext.Provider
      value={{
        contacts,
        deals,
        dealSummary,
        tickets,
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
        isCreateDealModalOpen,
        setIsCreateDealModalOpen,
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
        createDeal,
        updateDealStage,
        deleteDeal,
        refreshDeals,
        createTicket,
        updateTicketStatus,
        escalateTicket,
        refreshTickets,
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
