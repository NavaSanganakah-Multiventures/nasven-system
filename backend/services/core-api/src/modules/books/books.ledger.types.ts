/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Books Module — Double-Entry Ledger Contracts (Migration 0041)
 */

/* ------------------------------------------------------------------ *
 * Double-Entry Ledger Core (Migration 0041)
 * ------------------------------------------------------------------ */

export type AccountType = 'ASSET' | 'LIABILITY' | 'EQUITY' | 'INCOME' | 'EXPENSE';

export interface LedgerAccount {
  id: string;
  org_id: string;
  code: string;
  name: string;
  account_type: AccountType;
  account_group: string | null;
  is_system: boolean;
  is_active: boolean;
  opening_balance: number | string;
  created_at: string;
}

export interface BooksItem {
  id: string;
  org_id: string;
  name: string;
  sku: string | null;
  hsn_sac: string | null;
  uom: string;
  rate: number | string;
  gst_rate: number | string;
  cess_rate: number | string;
  is_service: boolean;
  is_active: boolean;
  created_at: string;
}

export interface CreateItemInput {
  name: string;
  sku?: string;
  hsnSac?: string;
  uom?: string;
  rate?: number;
  gstRate?: number;
  cessRate?: number;
  isService?: boolean;
}

export interface CreditNote {
  id: string;
  org_id: string;
  note_number: string;
  note_date: string;
  invoice_id: string;
  contact_id: string | null;
  reason: string | null;
  taxable_amount: number | string;
  cgst_amount: number | string;
  sgst_amount: number | string;
  igst_amount: number | string;
  total_amount: number | string;
  status: string;
  journal_entry_id: string | null;
  created_at: string;
}

export interface CreateCreditNoteInput {
  invoiceId: string;
  reason?: string;
  noteDate?: string;
  fullCredit?: boolean;
  lines?: Array<{
    description: string;
    qty?: number;
    unitPrice?: number;
    hsnCode?: string;
    gstRate?: number;
  }>;
}

export interface TrialBalanceRow {
  code: string;
  name: string;
  accountType: string;
  accountGroup: string | null;
  totalDebit: number;
  totalCredit: number;
  balance: number;
  balanceSide: 'DR' | 'CR';
}

export interface TrialBalance {
  period: { from: string; to: string };
  rows: TrialBalanceRow[];
  totalDebit: number;
  totalCredit: number;
  isBalanced: boolean;
}

export interface StatementLine {
  code: string;
  name: string;
  group: string | null;
  amount: number;
}

export interface ProfitAndLoss {
  period: { from: string; to: string };
  income: StatementLine[];
  expenses: StatementLine[];
  totalIncome: number;
  totalExpenses: number;
  netProfit: number;
}

export interface BalanceSheet {
  asOf: string;
  assets: StatementLine[];
  liabilities: StatementLine[];
  equity: StatementLine[];
  totalAssets: number;
  totalLiabilities: number;
  totalEquity: number;
  retainedEarnings: number;
  isBalanced: boolean;
}

export interface UpdateInvoiceStatusInput {
  status: InvoiceStatus;
  paymentMethod?: string;
  notes?: string;
}

export interface InvoiceFilters {
  status?: InvoiceStatus;
  customerName?: string;
  sourceModule?: string;
  q?: string;
  limit?: number;
  offset?: number;
}

export interface UnifiedCustomer {
  id: string;
  name: string;
  customerName: string;
  firstName: string;
  lastName: string | null;
  email: string | null;
  customerEmail: string | null;
  phone: string | null;
  customerPhone: string | null;
  customerGstin: string | null;
  leadStatus: string;
  customFields: Record<string, any>;
  createdAt: string;
  totalBilled: number;
  totalPaid: number;
  outstandingBalance: number;
  invoiceCount: number;
  invoicesCount: number;
}


