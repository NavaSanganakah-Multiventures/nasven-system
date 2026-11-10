export type InvoiceStatus = 'DRAFT' | 'ISSUED' | 'PARTIALLY_PAID' | 'PAID' | 'CANCELLED';

export interface InvoiceLineItem {
  description: string;
  qty: number;
  unitPrice: number;
}

export interface Invoice {
  id: string;
  org_id: string;
  contact_id?: string | null;
  invoice_number: string;
  customer_name: string;
  customer_gstin?: string | null;
  customer_email?: string | null;
  customer_phone?: string | null;
  billing_address?: string | null;
  due_date?: string | null;
  paid_at?: string | null;
  payment_method?: string | null;
  subtotal_amount?: string | number;
  total_amount: string | number;
  tax_amount: string | number;
  paid_amount?: string | number;
  status: InvoiceStatus;
  line_items: InvoiceLineItem[] | string | null;
  source_module?: string;
  source_ref_id?: string | null;
  is_deleted: boolean;
  deleted_at: string | null;
  created_at: string;
}

export interface PaymentReceipt {
  id: string;
  invoice_id: string;
  invoice_number?: string;
  customer_name?: string;
  amount: number | string;
  currency: string;
  payment_method: string;
  transaction_reference: string;
  receipt_number: string | null;
  notes: string | null;
  status: string;
  paid_at: string;
  created_at: string;
}

export interface RecordPaymentPayload {
  amount: number;
  paymentMethod: string;
  transactionReference?: string;
  receiptNumber?: string;
  notes?: string;
}

export interface CustomerLedgerItem {
  id?: string;
  customerName: string;
  customerGstin: string | null;
  customerEmail: string | null;
  customerPhone: string | null;
  leadStatus?: string;
  invoicesCount: number;
  totalBilled: number;
  totalPaid: number;
  outstandingBalance: number;
}

export interface GstReportData {
  period: string;
  totalInvoices: number;
  taxableTurnover: number;
  totalCgst: number;
  totalSgst: number;
  totalIgst: number;
  totalTax: number;
  grossTurnover: number;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn?: string;
}

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  orgId: string;
  role: string;
}

export interface AuthProfile {
  userId: string;
  email: string;
  orgId: string;
  role: string;
  permissions?: string[];
}

export interface LoginData {
  user?: AuthUser;
  tokens?: AuthTokens;
  activeOrgId?: string;
  requiresTwoFactor?: boolean;
  twoFactorToken?: string;
  method?: string;
  expiresIn?: string;
  devOtp?: string;
}

export interface TwoFactorData {
  user?: AuthUser;
  tokens?: AuthTokens;
}

export interface CreateInvoiceInput {
  customerName: string;
  contactId?: string;
  invoiceNumber?: string;
  customerGstin?: string;
  customerEmail?: string;
  customerPhone?: string;
  billingAddress?: string;
  dueDate?: string;
  notes?: string;
  terms?: string;
  status: InvoiceStatus;
  sourceModule?: string;
  sourceRefId?: string;
  items: InvoiceLineItem[];
}

export interface CrmContactOption {
  id: string;
  first_name: string;
  last_name?: string | null;
  company_name?: string | null;
  email?: string | null;
  phone?: string | null;
  tax_id?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  status?: string;
}

export interface HealthData {
  status: 'UP' | 'DOWN' | string;
  database?: {
    status?: string;
    latencyMs?: number;
    [key: string]: unknown;
  };
  environment?: string;
  uptime?: number;
}

export interface ApiErrorPayload {
  code?: string;
  message?: string;
}

/* ------------------------------------------------------------------ *
 * Double-Entry Ledger Core (Migration 0041)
 * ------------------------------------------------------------------ */

export type AccountType = 'ASSET' | 'LIABILITY' | 'EQUITY' | 'INCOME' | 'EXPENSE';

export interface LedgerAccount {
  id: string;
  code: string;
  name: string;
  account_type: AccountType;
  account_group: string | null;
  is_system: boolean;
  is_active: boolean;
  opening_balance: number | string;
  created_at: string;
}

export interface CreateAccountInput {
  code: string;
  name: string;
  accountType: AccountType;
  accountGroup?: string;
  openingBalance?: number;
}

export interface BooksItem {
  id: string;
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

/* ------------------------------------------------------------------ *
 * Phase 2 — Payables and e-invoicing
 * ------------------------------------------------------------------ */

export interface Vendor {
  id: string;
  name: string;
  gstin: string | null;
  phone: string | null;
  email: string | null;
  state_code: string | null;
  is_active: boolean;
  created_at: string;
}

export interface CreateVendorInput {
  name: string;
  gstin?: string;
  phone?: string;
  email?: string;
  addressLine?: string;
  stateCode?: string;
}

export interface PurchaseBill {
  id: string;
  bill_number: string;
  bill_date: string;
  vendor_name: string;
  vendor_gstin: string | null;
  taxable_amount: number | string;
  cgst_amount: number | string;
  sgst_amount: number | string;
  igst_amount: number | string;
  total_amount: number | string;
  paid_amount: number | string;
  status: 'UNPAID' | 'PARTIAL' | 'PAID' | 'VOID' | string;
  itc_eligible?: boolean;
  journal_entry_id: string | null;
}

export interface CreatePurchaseBillInput {
  vendorId?: string;
  vendorName: string;
  vendorGstin?: string;
  billNumber: string;
  billDate?: string;
  dueDate?: string;
  placeOfSupply?: string;
  itcEligible?: boolean;
  items: Array<{ description: string; qty?: number; unitPrice?: number; hsnCode?: string; gstRate?: number }>;
}

export interface ItcSummary {
  period: { from: string; to: string };
  bills: number;
  taxableValue: number;
  cgst: number;
  sgst: number;
  igst: number;
  totalInputTax: number;
  claimableTax: number;
  ineligibleTax: number;
}

export interface Expense {
  id: string;
  expense_date: string;
  category: string;
  vendor_name: string | null;
  amount: number | string;
  gst_amount: number | string;
  is_itc_claimable: boolean;
  payment_mode: string | null;
  journal_entry_id: string | null;
}

export interface CreateExpenseInput {
  expenseDate?: string;
  category: string;
  vendorName?: string;
  amount: number;
  gstAmount?: number;
  isItcClaimable?: boolean;
  paymentMode?: string;
}

export interface EInvoiceAttempt {
  id: string;
  status: 'PENDING' | 'SUCCESS' | 'FAILED' | 'MANUAL';
  provider: string;
  irn: string | null;
  ackNo: string | null;
  message: string;
}

/* ------------------------------------------------------------------ *
 * GST API credentials (per organisation, encrypted at rest)
 * ------------------------------------------------------------------ */

export interface GstCredential {
  id: string;
  provider: string;
  providerName: string | null;
  gstin: string;
  environment: string;
  status: 'PENDING' | 'CONNECTED' | 'FAILED' | 'DISABLED' | string;
  lastVerifiedAt: string | null;
  lastError: string | null;
  hasClientId: boolean;
  hasSecret: boolean;
  hasUsername: boolean;
}

export interface SaveGstCredentialInput {
  provider?: 'GSP' | 'IRP_DIRECT' | 'MANUAL';
  providerName?: string;
  gstin: string;
  environment?: 'SANDBOX' | 'PRODUCTION';
  baseUrl?: string;
  clientId?: string;
  clientSecret?: string;
  username?: string;
  password?: string;
}
