/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Books Module — Type Definitions & Contracts
 */

export type InvoiceStatus = 'DRAFT' | 'ISSUED' | 'PAID' | 'CANCELLED';

export interface InvoiceLineItem {
  description: string;
  qty: number;
  unitPrice: number;
}

export interface BooksInvoice {
  id: string;
  org_id: string;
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
  status: InvoiceStatus;
  line_items: InvoiceLineItem[] | string;
  is_deleted: boolean;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateInvoiceInput {
  customerName: string;
  invoiceNumber?: string;
  customerGstin?: string;
  customerEmail?: string;
  customerPhone?: string;
  billingAddress?: string;
  dueDate?: string;
  notes?: string;
  terms?: string;
  status?: InvoiceStatus;
  items?: InvoiceLineItem[];
}

export interface UpdateInvoiceStatusInput {
  status: InvoiceStatus;
  paymentMethod?: string;
  notes?: string;
}

export interface InvoiceFilters {
  status?: InvoiceStatus;
  customerName?: string;
  q?: string;
  limit?: number;
  offset?: number;
}

