export type InvoiceStatus = 'DRAFT' | 'ISSUED' | 'PAID' | 'CANCELLED';

export interface InvoiceLineItem {
  description: string;
  qty: number;
  unitPrice: number;
}

export interface Invoice {
  id: string;
  org_id: string;
  invoice_number: string;
  customer_name: string;
  total_amount: string | number;
  tax_amount: string | number;
  status: InvoiceStatus;
  line_items: InvoiceLineItem[] | string | null;
  is_deleted: boolean;
  deleted_at: string | null;
  created_at: string;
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
  invoiceNumber?: string;
  status: InvoiceStatus;
  items: InvoiceLineItem[];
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
