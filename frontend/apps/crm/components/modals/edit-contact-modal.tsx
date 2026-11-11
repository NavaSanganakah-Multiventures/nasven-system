'use client';

import React, { useState } from 'react';
import { X } from 'lucide-react';
import { useCrm } from '@/lib/crm-context';
import { Contact, LeadStatus } from '@/lib/types';

interface EditContactFormProps {
  contact: Contact;
  onClose: () => void;
}

function EditContactForm({ contact, onClose }: EditContactFormProps) {
  const { updateContact } = useCrm();

  const [firstName, setFirstName] = useState(contact.first_name);
  const [lastName, setLastName] = useState(contact.last_name || '');
  const [email, setEmail] = useState(contact.email || '');
  const [phone, setPhone] = useState(contact.phone || '');
  const [leadStatus, setLeadStatus] = useState<LeadStatus>(contact.lead_status);
  const [institutionName, setInstitutionName] = useState(
    (contact.custom_fields.institutionName as string) || ''
  );
  const [city, setCity] = useState((contact.custom_fields.city as string) || '');
  const [source, setSource] = useState((contact.custom_fields.source as string) || '');
  const [notes, setNotes] = useState((contact.custom_fields.notes as string) || '');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim()) return;

    setIsSubmitting(true);
    try {
      await updateContact(contact.id, {
        firstName,
        lastName,
        email,
        phone,
        leadStatus,
        leadSource: source,
        customFields: {
          ...contact.custom_fields,
          institutionName,
          city,
          source,
          notes,
        },
      });
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="p-4 space-y-3.5 text-xs">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-neutral-700 dark:text-neutral-300 font-medium mb-1">
            First Name *
          </label>
          <input
            type="text"
            required
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            className="w-full px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-neutral-900 dark:text-white outline-none focus:border-sky-500"
          />
        </div>
        <div>
          <label className="block text-neutral-700 dark:text-neutral-300 font-medium mb-1">
            Last Name
          </label>
          <input
            type="text"
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            className="w-full px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-neutral-900 dark:text-white outline-none focus:border-sky-500"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-neutral-700 dark:text-neutral-300 font-medium mb-1">
            Email
          </label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-neutral-900 dark:text-white outline-none focus:border-sky-500 font-mono"
          />
        </div>
        <div>
          <label className="block text-neutral-700 dark:text-neutral-300 font-medium mb-1">
            Phone Number
          </label>
          <input
            type="text"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-neutral-900 dark:text-white outline-none focus:border-sky-500 font-mono tabular-nums"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-neutral-700 dark:text-neutral-300 font-medium mb-1">
            Lead Status
          </label>
          <select
            value={leadStatus}
            onChange={(e) => setLeadStatus(e.target.value as LeadStatus)}
            className="w-full px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-neutral-900 dark:text-white outline-none focus:border-sky-500"
          >
            <option value="NEW">NEW</option>
            <option value="CONTACTED">CONTACTED</option>
            <option value="QUALIFIED">QUALIFIED</option>
            <option value="PROPOSAL_SENT">PROPOSAL_SENT</option>
            <option value="CONVERTED">CONVERTED</option>
            <option value="LOST">LOST</option>
          </select>
        </div>
        <div>
          <label className="block text-neutral-700 dark:text-neutral-300 font-medium mb-1">
            City / Region
          </label>
          <input
            type="text"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="w-full px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-neutral-900 dark:text-white outline-none focus:border-sky-500"
          />
        </div>
      </div>

      <div>
        <label className="block text-neutral-700 dark:text-neutral-300 font-medium mb-1">
          Institution / School Name
        </label>
        <input
          type="text"
          value={institutionName}
          onChange={(e) => setInstitutionName(e.target.value)}
          className="w-full px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-neutral-900 dark:text-white outline-none focus:border-sky-500"
        />
      </div>

      <div>
        <label className="block text-neutral-700 dark:text-neutral-300 font-medium mb-1">
          Notes & Requirements
        </label>
        <textarea
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="w-full px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-neutral-900 dark:text-white outline-none focus:border-sky-500"
        />
      </div>

      <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-200 dark:border-neutral-800">
        <button
          type="button"
          onClick={onClose}
          className="px-3.5 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="px-4 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-medium shadow-sm transition-colors disabled:opacity-50"
        >
          {isSubmitting ? 'Updating...' : 'Save Changes'}
        </button>
      </div>
    </form>
  );
}

export function EditContactModal() {
  const { editingContact, setEditingContact } = useCrm();

  if (!editingContact) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-2xl">
        <div className="flex items-center justify-between p-4 border-b border-neutral-200 dark:border-neutral-800">
          <div>
            <h2 className="text-sm font-bold text-neutral-900 dark:text-white">
              Edit Lead Details
            </h2>
            <p className="text-xs text-neutral-500 font-mono">
              ID: {editingContact.id}
            </p>
          </div>
          <button
            onClick={() => setEditingContact(null)}
            className="p-1 rounded-md text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <EditContactForm
          key={editingContact.id}
          contact={editingContact}
          onClose={() => setEditingContact(null)}
        />
      </div>
    </div>
  );
}
