/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Books Module — Type Definitions & Contracts
 */

export type InvoiceStatus = 'DRAFT' | 'ISSUED' | 'PARTIALLY_PAID' | 'PAID' | 'CANCELLED';

export interface InvoiceLineItem {
  description: string;
  qty: number;
  unitPrice: number;
  hsnCode?: string;
}

export interface BooksInvoice {
  id: string;
  org_id: string;
  contact_id?: string | null;
  invoice_number: string;
  customer_name: string;
  customer_gstin: string | null;
  customer_email: string | null;
  customer_phone: string | null;
  billing_address: string | null;
  due_date: string | null;
  paid_at: string | null;
  payment_method: string | null;
  notes: string | null;
  terms: string | null;
  subtotal_amount: number | string;
  total_amount: number | string;
  tax_amount: number | string;
  paid_amount: number | string;
  status: InvoiceStatus;
  line_items: InvoiceLineItem[] | string;
  source_module?: string;
  source_ref_id?: string | null;
  is_deleted: boolean;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface BooksPayment {
  id: string;
  org_id: string;
  invoice_id: string;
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

export interface RecordPaymentInput {
  amount: number;
  paymentMethod: string;
  transactionReference?: string;
  receiptNumber?: string;
  notes?: string;
  paidAt?: string;
}

export interface CustomerLedgerSummary {
  customerName: string;
  customerGstin: string | null;
  customerEmail: string | null;
  customerPhone: string | null;
  totalBilled: number;
  totalPaid: number;
  outstandingBalance: number;
  invoicesCount: number;
}

export interface GstReportSummary {
  period: string;
  totalInvoices: number;
  taxableTurnover: number;
  totalCgst: number;
  totalSgst: number;
  totalIgst: number;
  totalTax: number;
  grossTurnover: number;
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
  invoiceDate?: string;
  /** Two-digit GST state code of the buyer; drives CGST/SGST vs IGST. */
  placeOfSupply?: string;
  notes?: string;
  terms?: string;
  status?: InvoiceStatus;
  sourceModule?: string;
  sourceRefId?: string;
  items?: InvoiceLineItem[];
}

// Ledger-core contracts live in their own file to keep this one small (Rule 12).
export * from './books.ledger.types';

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
