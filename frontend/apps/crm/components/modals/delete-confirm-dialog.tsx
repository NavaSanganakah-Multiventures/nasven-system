'use client';

import React, { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { useCrm } from '@/lib/crm-context';

export function DeleteConfirmDialog() {
  const { deletingContact, setDeletingContact, deleteContact } = useCrm();
  const [isDeleting, setIsDeleting] = useState(false);

  if (!deletingContact) return null;

  const handleConfirm = async () => {
    setIsDeleting(true);
    try {
      await deleteContact(deletingContact.id);
      setDeletingContact(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-2xl p-5">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-9 h-9 rounded-full bg-red-100 dark:bg-red-950/40 text-red-600 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-neutral-900 dark:text-white">
              Delete Contact
            </h3>
            <p className="text-xs text-neutral-500">
              This action will remove the lead permanently from the CRM database.
            </p>
          </div>
        </div>

        <div className="p-3 my-3 rounded-lg bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-800 text-xs text-neutral-700 dark:text-neutral-300">
          <div className="font-semibold text-neutral-900 dark:text-white">
            {deletingContact.first_name} {deletingContact.last_name}
          </div>
          <div className="text-[11px] text-neutral-500 font-mono">
            {deletingContact.email} · {deletingContact.phone}
          </div>
          {deletingContact.custom_fields.institutionName && (
            <div className="text-[11px] text-neutral-400 mt-1">
              {String(deletingContact.custom_fields.institutionName)}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => setDeletingContact(null)}
            className="px-3.5 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isDeleting}
            onClick={handleConfirm}
            className="px-4 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white font-medium text-xs shadow-sm transition-colors disabled:opacity-50"
          >
            {isDeleting ? 'Deleting...' : 'Delete Lead'}
          </button>
        </div>
      </div>
    </div>
  );
}
