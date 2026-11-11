'use client';

import React, { useState } from 'react';
import { X, Plus, Trash2 } from 'lucide-react';
import { useCrm } from '@/lib/crm-context';
import { LeadStatus } from '@/lib/types';

export function CreateContactModal() {
  const { isCreateModalOpen, setIsCreateModalOpen, createContact } = useCrm();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('+91');
  const [leadStatus, setLeadStatus] = useState<LeadStatus>('NEW');

  // Standard institution fields
  const [institutionName, setInstitutionName] = useState('');
  const [city, setCity] = useState('Biaora');
  const [source, setSource] = useState('Direct Referral');
  const [notes, setNotes] = useState('');

  // Additional custom key-value pairs
  const [customFieldsList, setCustomFieldsList] = useState<{ key: string; value: string }[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isCreateModalOpen) return null;

  const handleAddCustomField = () => {
    setCustomFieldsList([...customFieldsList, { key: '', value: '' }]);
  };

  const handleRemoveCustomField = (index: number) => {
    setCustomFieldsList(customFieldsList.filter((_, i) => i !== index));
  };

  const handleCustomFieldChange = (index: number, key: string, value: string) => {
    const updated = [...customFieldsList];
    updated[index] = { key, value };
    setCustomFieldsList(updated);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim()) return;

    setIsSubmitting(true);
    try {
      const customFields: Record<string, string | number> = {
        city,
        source,
        institutionName,
        notes,
      };

      customFieldsList.forEach((item) => {
        if (item.key.trim()) {
          customFields[item.key.trim()] = item.value;
        }
      });

      await createContact({
        firstName,
        lastName,
        email,
        phone,
        leadStatus,
        leadSource: source,
        customFields,
      });

      setIsCreateModalOpen(false);
      // Reset form
      setFirstName('');
      setLastName('');
      setEmail('');
      setPhone('+91');
      setInstitutionName('');
      setNotes('');
      setCustomFieldsList([]);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-2xl">
        <div className="flex items-center justify-between p-4 border-b border-neutral-200 dark:border-neutral-800">
          <div>
            <h2 className="text-sm font-bold text-neutral-900 dark:text-white">
              Create New Contact / Lead
            </h2>
            <p className="text-xs text-neutral-500">
              Registers contact directly with Nasven Dedicated VPS Core API
            </p>
          </div>
          <button
            onClick={() => setIsCreateModalOpen(false)}
            className="p-1 rounded-md text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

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
                placeholder="e.g. Ramesh"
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
                placeholder="e.g. Sharma"
                className="w-full px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-neutral-900 dark:text-white outline-none focus:border-sky-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-neutral-700 dark:text-neutral-300 font-medium mb-1">
                Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ramesh@example.com"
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
                placeholder="+919876543210"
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
                placeholder="Biaora, Rajgarh, Bhopal"
                className="w-full px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-neutral-900 dark:text-white outline-none focus:border-sky-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-neutral-700 dark:text-neutral-300 font-medium mb-1">
              Institution / School / Organization
            </label>
            <input
              type="text"
              value={institutionName}
              onChange={(e) => setInstitutionName(e.target.value)}
              placeholder="e.g. Vedanta Gurukul Senior Vidyapeeth"
              className="w-full px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-neutral-900 dark:text-white outline-none focus:border-sky-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-neutral-700 dark:text-neutral-300 font-medium mb-1">
                Lead Source
              </label>
              <select
                value={source}
                onChange={(e) => setSource(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-neutral-900 dark:text-white outline-none focus:border-sky-500"
              >
                <option value="Direct Referral">Direct Referral</option>
                <option value="Website Form">Website Form</option>
                <option value="Exhibition Stall">Exhibition Stall</option>
                <option value="LinkedIn Inbound">LinkedIn Inbound</option>
                <option value="Cold Outreach">Cold Outreach</option>
                <option value="Alumni Network">Alumni Network</option>
              </select>
            </div>
            <div>
              <label className="block text-neutral-700 dark:text-neutral-300 font-medium mb-1">
                Initial Notes
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Requirements, student count, budget"
                className="w-full px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-neutral-900 dark:text-white outline-none focus:border-sky-500"
              />
            </div>
          </div>

          {/* Dynamic Custom Fields Section */}
          <div className="pt-2 border-t border-neutral-200 dark:border-neutral-800">
            <div className="flex items-center justify-between mb-2">
              <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                Custom Fields (Extensible JSON)
              </span>
              <button
                type="button"
                onClick={handleAddCustomField}
                className="flex items-center gap-1 text-[11px] text-sky-500 hover:text-sky-400"
              >
                <Plus className="w-3 h-3" />
                <span>Add Key-Value</span>
              </button>
            </div>

            {customFieldsList.map((cf, idx) => (
              <div key={idx} className="flex items-center gap-2 mb-2">
                <input
                  type="text"
                  placeholder="Key (e.g. studentCount)"
                  value={cf.key}
                  onChange={(e) => handleCustomFieldChange(idx, e.target.value, cf.value)}
                  className="w-1/2 px-2.5 py-1 rounded-md border border-neutral-300 dark:border-neutral-700 bg-transparent text-neutral-900 dark:text-white outline-none font-mono text-[11px]"
                />
                <input
                  type="text"
                  placeholder="Value (e.g. 500)"
                  value={cf.value}
                  onChange={(e) => handleCustomFieldChange(idx, cf.key, e.target.value)}
                  className="w-1/2 px-2.5 py-1 rounded-md border border-neutral-300 dark:border-neutral-700 bg-transparent text-neutral-900 dark:text-white outline-none text-[11px]"
                />
                <button
                  type="button"
                  onClick={() => handleRemoveCustomField(idx)}
                  className="p-1 text-neutral-400 hover:text-red-400"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-200 dark:border-neutral-800">
            <button
              type="button"
              onClick={() => setIsCreateModalOpen(false)}
              className="px-3.5 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-medium shadow-sm transition-colors disabled:opacity-50"
            >
              {isSubmitting ? 'Saving...' : 'Create Lead'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
