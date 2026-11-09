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
