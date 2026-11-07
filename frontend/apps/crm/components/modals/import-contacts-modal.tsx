'use client';

import React, { useState } from 'react';
import { X, Upload, FileText, CheckCircle2, AlertCircle } from 'lucide-react';
import { useCrm } from '@/lib/crm-context';
import { CreateContactInput, LeadStatus } from '@/lib/types';

const SAMPLE_CSV = `First Name,Last Name,Email,Phone,Status,Institution,City
Acharya,Dheerendra,dheerendra@navasanganakah.com,+919876543210,QUALIFIED,Aditya Vedika,Biaora
Ramesh,Sharma,ramesh@example.com,+919826012345,NEW,Sanskrit Gurukul,Bhopal
Suresh,Verma,suresh@example.com,+919425098765,CONTACTED,Vedic School,Indore`;

export function ImportContactsModal() {
  const { isImportModalOpen, setIsImportModalOpen, bulkImportContacts, showToast } = useCrm();

  const [rawText, setRawText] = useState('');
  const [parsedList, setParsedList] = useState<CreateContactInput[]>([]);
  const [isImporting, setIsImporting] = useState(false);

  if (!isImportModalOpen) return null;

  const handleParse = (text: string) => {
    setRawText(text);
    const lines = text.trim().split('\n').filter((l) => l.trim().length > 0);
    if (lines.length < 2) {
      setParsedList([]);
      return;
    }

    const items: CreateContactInput[] = [];
    // Skip header line
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(',').map((c) => c.trim().replace(/^["']|["']$/g, ''));
      if (cols.length >= 1 && cols[0]) {
        const firstName = cols[0];
        const lastName = cols[1] || undefined;
        const email = cols[2] || undefined;
        const phone = cols[3] || undefined;
        const statusRaw = (cols[4] || 'NEW').toUpperCase() as LeadStatus;
        const leadStatus: LeadStatus = ['NEW', 'CONTACTED', 'QUALIFIED', 'PROPOSAL_SENT', 'CONVERTED', 'LOST'].includes(statusRaw)
          ? statusRaw
          : 'NEW';
        const institutionName = cols[5] || undefined;
        const city = cols[6] || undefined;

        items.push({
          firstName,
          lastName,
          email,
          phone,
          leadStatus,
          customFields: {
            institutionName,
            city,
            source: 'CSV Bulk Import',
          },
        });
      }
    }
    setParsedList(items);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      handleParse(content || '');
    };
    reader.readAsText(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (parsedList.length === 0) {
      showToast('Please provide valid CSV data to import');
      return;
    }

    setIsImporting(true);
    try {
      await bulkImportContacts(parsedList);
      setIsImportModalOpen(false);
      setRawText('');
      setParsedList([]);
    } catch {
      showToast('Failed to import contacts');
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
      <div className="w-full max-w-xl rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="p-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-neutral-900 dark:text-white flex items-center gap-2">
              <Upload className="w-4 h-4 text-sky-500" />
              <span>Bulk Import Contacts (CSV)</span>
            </h2>
            <p className="text-xs text-neutral-500">
              Upload or paste a CSV list of leads and institutional contacts
            </p>
          </div>
          <button
            onClick={() => setIsImportModalOpen(false)}
            className="p-1 rounded-lg text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <form onSubmit={handleSubmit} className="p-4 space-y-4 text-xs">
          {/* File input strip & Sample button */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl border border-dashed border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800/40">
            <label className="flex items-center gap-2 cursor-pointer text-sky-600 dark:text-sky-400 font-medium">
              <FileText className="w-4 h-4" />
              <span>Select CSV File</span>
              <input type="file" accept=".csv,text/csv" onChange={handleFileUpload} className="hidden" />
            </label>
            <button
              type="button"
              onClick={() => handleParse(SAMPLE_CSV)}
              className="text-[11px] text-neutral-500 hover:text-neutral-900 dark:hover:text-white underline font-mono"
            >
              Load Sample Template
            </button>
          </div>

          {/* Text Area */}
          <div>
            <label className="block text-neutral-700 dark:text-neutral-300 font-medium mb-1">
              CSV Content (Headers: First Name, Last Name, Email, Phone, Status, Institution, City)
            </label>
            <textarea
              rows={5}
              value={rawText}
              onChange={(e) => handleParse(e.target.value)}
              placeholder="Paste comma-separated rows here..."
              className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white outline-none focus:border-sky-500 font-mono text-[11px] leading-relaxed"
            />
          </div>

          {/* Parsed Preview */}
          {parsedList.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-neutral-900 dark:text-white flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Ready to Import: {parsedList.length} Contacts</span>
                </span>
              </div>
              <div className="max-h-36 overflow-y-auto rounded-lg border border-neutral-200 dark:border-neutral-800 divide-y divide-neutral-100 dark:divide-neutral-800">
                {parsedList.slice(0, 5).map((item, idx) => (
                  <div key={idx} className="p-2 flex items-center justify-between text-[11px]">
                    <div>
                      <span className="font-medium text-neutral-900 dark:text-white">
                        {item.firstName} {item.lastName || ''}
                      </span>
                      <span className="text-neutral-400 ml-2 font-mono">
                        {item.email || item.phone || 'No contact info'}
                      </span>
                    </div>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-50 dark:bg-sky-950 text-sky-600 font-mono">
                      {item.leadStatus}
                    </span>
                  </div>
                ))}
                {parsedList.length > 5 && (
                  <div className="p-2 text-center text-[10px] text-neutral-400 font-mono">
                    + {parsedList.length - 5} more rows parsed
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Form Actions */}
          <div className="pt-2 flex items-center justify-end gap-2 border-t border-neutral-100 dark:border-neutral-800">
            <button
              type="button"
              onClick={() => setIsImportModalOpen(false)}
              className="px-3.5 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isImporting || parsedList.length === 0}
              className="px-4 py-1.5 rounded-lg bg-sky-600 text-white font-semibold hover:bg-sky-500 transition-colors disabled:opacity-50"
            >
              {isImporting ? 'Importing...' : `Import ${parsedList.length} Contacts`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
