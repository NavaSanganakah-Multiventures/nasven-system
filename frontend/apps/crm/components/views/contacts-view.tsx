'use client';

import React, { useState, useMemo } from 'react';
import {
  Search,
  Filter,
  Plus,
  Eye,
  Edit2,
  Trash2,
  Phone,
  MessageCircle,
  Mail,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Upload,
  Download,
} from 'lucide-react';
import { useCrm } from '@/lib/crm-context';
import { Contact, LeadStatus } from '@/lib/types';

export function ContactsView() {
  const {
    contacts,
    searchQuery,
    setSearchQuery,
    statusFilter,
    setStatusFilter,
    cityFilter,
    setCityFilter,
    setActiveContact,
    setEditingContact,
    setDeletingContact,
    setIsCreateModalOpen,
    setIsImportModalOpen,
    exportCsv,
  } = useCrm();

  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  // Filter contacts
  // ⚡ Bolt Optimization: Memoize expensive contact filtering to prevent recalculation on every render
  const filtered = useMemo(() => {
    return contacts.filter((c) => {
      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = `${c.first_name} ${c.last_name}`.toLowerCase().includes(q);
        const matchEmail = c.email.toLowerCase().includes(q);
        const matchPhone = c.phone.toLowerCase().includes(q);
        const matchInst = String(c.custom_fields.institutionName || '').toLowerCase().includes(q);
        const matchCity = String(c.custom_fields.city || '').toLowerCase().includes(q);
        if (!matchName && !matchEmail && !matchPhone && !matchInst && !matchCity) {
          return false;
        }
      }

      // Status filter
      if (statusFilter !== 'ALL' && c.lead_status !== statusFilter) {
        return false;
      }

      // City filter
      if (cityFilter !== 'ALL' && c.custom_fields.city !== cityFilter) {
        return false;
      }

      return true;
    });
  }, [contacts, searchQuery, statusFilter, cityFilter]);

  const totalPages = Math.ceil(filtered.length / pageSize) || 1;
  const paginatedContacts = filtered.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  // ⚡ Bolt Optimization: Memoize unique cities extraction to avoid mapping and set creation on re-renders
  const uniqueCities = useMemo(() => {
    return Array.from(
      new Set(contacts.map((c) => c.custom_fields.city).filter(Boolean))
    );
  }, [contacts]);

  const getStatusBadgeStyle = (status: LeadStatus) => {
    switch (status) {
      case 'NEW':
        return 'text-sky-600 dark:text-sky-400';
      case 'CONTACTED':
        return 'text-amber-600 dark:text-amber-400';
      case 'QUALIFIED':
        return 'text-purple-600 dark:text-purple-400 font-bold';
      case 'PROPOSAL_SENT':
        return 'text-indigo-600 dark:text-indigo-400';
      case 'CONVERTED':
        return 'text-emerald-600 dark:text-emerald-400 font-bold';
      case 'LOST':
        return 'text-neutral-400';
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Search & Filter Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 bg-white dark:bg-neutral-900 p-4 rounded-xl border border-neutral-200 dark:border-neutral-800">
        <div className="flex flex-1 items-center gap-2 max-w-md px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-xs">
          <Search className="w-4 h-4 text-neutral-400 shrink-0" />
          <input
            type="text"
            placeholder="Search by name, institution, email, phone, or city..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full bg-transparent outline-none text-neutral-900 dark:text-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Status Filter */}
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-neutral-400">Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as LeadStatus | 'ALL');
                setCurrentPage(1);
              }}
              className="px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-neutral-900 dark:text-white outline-none"
            >
              <option value="ALL">All Statuses</option>
              <option value="NEW">NEW</option>
              <option value="CONTACTED">CONTACTED</option>
              <option value="QUALIFIED">QUALIFIED</option>
              <option value="PROPOSAL_SENT">PROPOSAL_SENT</option>
              <option value="CONVERTED">CONVERTED</option>
              <option value="LOST">LOST</option>
            </select>
          </div>

          {/* City Filter */}
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-neutral-400">City:</span>
            <select
              value={cityFilter}
              onChange={(e) => {
                setCityFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-neutral-900 dark:text-white outline-none"
            >
              <option value="ALL">All Cities</option>
              {uniqueCities.map((city) => (
                <option key={String(city)} value={String(city)}>
                  {String(city)}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <button
              onClick={() => setIsImportModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-300 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded-lg transition-colors whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import CSV</span>
            </button>
            <button
              onClick={exportCsv}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-300 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded-lg transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              onClick={() => setIsCreateModalOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-sky-600 hover:bg-sky-500 rounded-lg shadow-sm transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Lead</span>
            </button>
          </div>
        </div>
      </div>

      {/* High-Density Data Grid */}
      <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-neutral-50 dark:bg-neutral-800/80 border-b border-neutral-200 dark:border-neutral-800 text-neutral-500 uppercase tracking-wider text-[10px]">
              <tr>
                <th className="py-3 px-4">Contact & Institution</th>
                <th className="py-3 px-4">Direct Contact</th>
                <th className="py-3 px-4">Location</th>
                <th className="py-3 px-4">Stage</th>
                <th className="py-3 px-4">AI Score</th>
                <th className="py-3 px-4">Source</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
              {paginatedContacts.map((contact) => {
                const score = contact.custom_fields.leadScore;
                const tier = contact.custom_fields.qualityTier;
                const cleanPhone = contact.phone.replace(/[^0-9]/g, '');

                return (
                  <tr
                    key={contact.id}
                    className="hover:bg-neutral-50/80 dark:hover:bg-neutral-800/50 transition-colors"
                  >
                    {/* Contact & Institution */}
                    <td className="py-3 px-4">
                      <div
                        onClick={() => setActiveContact(contact)}
                        className="font-bold text-neutral-900 dark:text-white hover:text-sky-500 cursor-pointer"
                      >
                        {contact.first_name} {contact.last_name}
                      </div>
                      <div className="text-[11px] text-neutral-500">
                        {String(contact.custom_fields.institutionName || 'Individual Prospect')}
                      </div>
                    </td>

                    {/* Direct Contact */}
                    <td className="py-3 px-4 font-mono">
                      <div className="text-neutral-800 dark:text-neutral-200 tabular-nums">
                        {contact.phone}
                      </div>
                      <div className="text-[11px] text-neutral-400">
                        {contact.email}
                      </div>
                    </td>

                    {/* Location */}
                    <td className="py-3 px-4">
                      <span className="text-neutral-700 dark:text-neutral-300">
                        {String(contact.custom_fields.city || 'MP')}
                      </span>
                    </td>

                    {/* Stage */}
                    <td className="py-3 px-4">
                      <span className={`font-mono font-semibold ${getStatusBadgeStyle(contact.lead_status)}`}>
                        {contact.lead_status}
                      </span>
                    </td>

                    {/* AI Score */}
                    <td className="py-3 px-4 font-mono">
                      {score !== undefined ? (
                        <div className="flex items-center gap-1">
                          <span
                            className={`font-bold tabular-nums ${
                              tier === 'HOT' || score >= 80
                                ? 'text-emerald-500'
                                : 'text-sky-500'
                            }`}
                          >
                            {score}
                          </span>
                          <span className="text-[10px] text-neutral-400">
                            ({tier || 'HOT'})
                          </span>
                        </div>
                      ) : (
                        <span className="text-[11px] text-neutral-400 italic">
                          Unscored
                        </span>
                      )}
                    </td>

                    {/* Source */}
                    <td className="py-3 px-4 text-neutral-500">
                      <div>{contact.lead_source || String(contact.custom_fields.source || 'DIRECT')}</div>
                      {contact.assigned_user_name && (
                        <div className="text-[10px] text-sky-500 font-medium">
                          👤 {contact.assigned_user_name}
                        </div>
                      )}
                    </td>

                    {/* Actions */}
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <a
                          href={`tel:${contact.phone}`}
                          title="Call Lead"
                          className="p-1.5 rounded text-neutral-400 hover:text-sky-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                        >
                          <Phone className="w-3.5 h-3.5" />
                        </a>
                        <a
                          href={`https://wa.me/${cleanPhone}`}
                          target="_blank"
                          rel="noreferrer"
                          title="WhatsApp Message"
                          className="p-1.5 rounded text-neutral-400 hover:text-emerald-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                        </a>
                        <button
                          onClick={() => setActiveContact(contact)}
                          title="View Details & AI Score"
                          className="p-1.5 rounded text-neutral-400 hover:text-indigo-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setEditingContact(contact)}
                          title="Edit Lead"
                          className="p-1.5 rounded text-neutral-400 hover:text-amber-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setDeletingContact(contact)}
                          title="Delete Lead"
                          className="p-1.5 rounded text-neutral-400 hover:text-red-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {paginatedContacts.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-neutral-400">
                    No matching contacts found. Try adjusting your search query or filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="p-3 border-t border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/50 flex items-center justify-between text-xs text-neutral-500">
          <div>
            Showing <strong className="text-neutral-900 dark:text-white tabular-nums font-mono">{paginatedContacts.length}</strong> of{' '}
            <strong className="text-neutral-900 dark:text-white tabular-nums font-mono">{filtered.length}</strong> contacts
          </div>
          <div className="flex items-center gap-2">
            <button
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded border border-neutral-300 dark:border-neutral-700 disabled:opacity-40 hover:bg-neutral-100 dark:hover:bg-neutral-800"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="font-mono text-[11px] tabular-nums">
              Page {currentPage} of {totalPages}
            </span>
            <button
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded border border-neutral-300 dark:border-neutral-700 disabled:opacity-40 hover:bg-neutral-100 dark:hover:bg-neutral-800"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
