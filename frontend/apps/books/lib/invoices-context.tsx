'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { ApiError, booksApi } from './api';
import { useAuth } from './auth-context';
import type { CreateInvoiceInput, Invoice } from './types';

interface InvoicesContextValue {
  invoices: Invoice[];
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  lastUpdated: string | null;
  refresh: () => Promise<void>;
  createInvoice: (input: CreateInvoiceInput) => Promise<Invoice>;
  deleteInvoice: (id: string) => Promise<string>;
}

const InvoicesContext = createContext<InvoicesContextValue | undefined>(undefined);

export function InvoicesProvider({ children }: { children: React.ReactNode }) {
  const { status, invalidateSession } = useAuth();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);

  const load = useCallback(
    async (quiet = false) => {
      if (quiet) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const rows = await booksApi.listInvoices();
        setInvoices(rows);
        setLastUpdated(new Date().toISOString());
      } catch (err) {
        if (err instanceof ApiError && err.code === 'SESSION_EXPIRED') {
          invalidateSession();
          return;
        }
        setError(err instanceof Error ? err.message : 'Invoices could not be loaded.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [invalidateSession]
  );

  useEffect(() => {
    if (status !== 'authenticated') return;
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [status, load]);

  const refresh = useCallback(async () => {
    await load(true);
  }, [load]);

  const createInvoice = useCallback(async (input: CreateInvoiceInput) => {
    const created = await booksApi.createInvoice(input);
    setInvoices((current) => [created, ...current]);
    setLastUpdated(new Date().toISOString());
    return created;
  }, []);

  const deleteInvoice = useCallback(async (id: string) => {
    const message = await booksApi.deleteInvoice(id);
    setInvoices((current) => current.filter((invoice) => invoice.id !== id));
    setLastUpdated(new Date().toISOString());
    return message;
  }, []);

  const value = useMemo(
    () => ({
      invoices,
      loading,
      refreshing,
      error,
      lastUpdated,
      refresh,
      createInvoice,
      deleteInvoice,
    }),
    [invoices, loading, refreshing, error, lastUpdated, refresh, createInvoice, deleteInvoice]
  );

  return <InvoicesContext.Provider value={value}>{children}</InvoicesContext.Provider>;
}

export function useInvoices(): InvoicesContextValue {
  const context = useContext(InvoicesContext);
  if (!context) throw new Error('useInvoices must be used within InvoicesProvider');
  return context;
}
