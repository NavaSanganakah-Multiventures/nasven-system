export type Role = 'OWNER' | 'ADMIN' | 'MANAGER' | 'STAFF';

export type LeadStatus =
  | 'NEW'
  | 'CONTACTED'
  | 'QUALIFIED'
  | 'PROPOSAL_SENT'
  | 'CONVERTED'
  | 'LOST';

export interface User {
  id: string;
  email: string;
  fullName: string;
  orgId: string;
  role: Role;
  permissions?: string[];
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: string;
}

export interface AuthLoginResponse {
  success: boolean;
  data: {
    user: User;
    tokens: AuthTokens;
    requiresTwoFactor?: boolean;
    twoFactorToken?: string;
  };
}

export interface CustomFields {
  city?: string;
  source?: string;
  institutionName?: string;
  leadScore?: number;
  qualityTier?: 'HOT' | 'WARM' | 'COLD';
  notes?: string;
  budget?: string;
  preferredCourse?: string;
  studentCount?: number | string;
  [key: string]: unknown;
}

export interface Contact {
  id: string;
  org_id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  lead_status: LeadStatus;
  assigned_to?: string | null;
  assigned_user_name?: string | null;
  lead_source?: string;
  custom_fields: CustomFields;
  created_at: string;
  updated_at: string;
}

export interface CreateContactInput {
  firstName: string;
  lastName?: string;
  email?: string;
  phone?: string;
  leadStatus?: LeadStatus;
  assignedTo?: string;
  leadSource?: string;
  customFields?: CustomFields;
}

export interface UpdateContactInput {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  leadStatus?: LeadStatus;
  assignedTo?: string;
  leadSource?: string;
  customFields?: CustomFields;
}

export interface CrmActivity {
  id: string;
  org_id: string;
  contact_id: string;
  deal_id?: string | null;
  user_id?: string | null;
  user_name?: string | null;
  activity_type: 'CALL' | 'WHATSAPP' | 'EMAIL' | 'MEETING' | 'NOTE' | 'STATUS_CHANGE' | 'STAGE_CHANGE';
  title: string;
  description?: string | null;
  metadata?: Record<string, unknown>;
  created_at: string;
}

export interface AiAnalysisResult {
  leadScore: number;
  qualityTier: 'HOT' | 'WARM' | 'COLD';
  recommendedNextStep: string;
  provider: string;
  latencyMs: number;
}

// ----------------------------------------------------------------------------
// CRM Deals & Sales Pipeline Architecture
// ----------------------------------------------------------------------------

export type DealStage =
  | 'QUALIFICATION'
  | 'PROPOSAL'
  | 'NEGOTIATION'
  | 'CLOSED_WON'
  | 'CLOSED_LOST';

export interface Deal {
  id: string;
  org_id: string;
  title: string;
  contact_id?: string | null;
  pipeline_stage: DealStage;
  amount: number;
  currency: string;
  probability: number;
  expected_close_date?: string | null;
  notes?: string | null;
  custom_fields?: Record<string, unknown>;
  contact_first_name?: string | null;
  contact_last_name?: string | null;
  contact_email?: string | null;
  contact_phone?: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateDealInput {
  title: string;
  contactId?: string | null;
  pipelineStage?: DealStage;
  amount?: number;
  currency?: string;
  probability?: number;
  expectedCloseDate?: string | null;
  notes?: string | null;
  customFields?: Record<string, unknown>;
}

export interface UpdateDealInput {
  title?: string;
  contactId?: string | null;
  pipelineStage?: DealStage;
  amount?: number;
  currency?: string;
  probability?: number;
  expectedCloseDate?: string | null;
  notes?: string | null;
  customFields?: Record<string, unknown>;
}

export interface PipelineSummary {
  stages: Record<string, { count: number; totalAmount: number }>;
  totalDeals: number;
  totalValue: number;
  wonValue: number;
  wonCount: number;
  winRate: number;
}

// ----------------------------------------------------------------------------
// Desk (Support, Helpdesk & SLA Escalation) Architecture
// ----------------------------------------------------------------------------

export type TicketPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
export type TicketStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';

export interface DeskTicketSla {
  slaHours: number;
  slaDueAt: string;
  isBreached: boolean;
  hoursRemaining: number;
}

export interface DeskTicket {
  id: string;
  org_id: string;
  creator_id: string;
  assigned_to?: string | null;
  subject: string;
  description?: string | null;
  priority: TicketPriority;
  status: TicketStatus;
  sla_due_at?: string | null;
  is_escalated: boolean;
  resolved_at?: string | null;
  created_at: string;
  updated_at: string;
  creator_name?: string | null;
  creator_email?: string | null;
  assigned_name?: string | null;
  assigned_email?: string | null;
  sla?: DeskTicketSla;
}

export interface CreateTicketInput {
  subject: string;
  description?: string;
  priority?: TicketPriority;
}

export interface TicketMessage {
  id: string;
  org_id: string;
  ticket_id: string;
  sender_id: string;
  message: string;
  is_internal: boolean;
  created_at: string;
  sender_name?: string | null;
  sender_email?: string | null;
  sender_role?: string | null;
}

// ----------------------------------------------------------------------------
// Sovereign Cross-Module Data Mesh (Rule 09) — 360° Unified Client Profile
// ----------------------------------------------------------------------------

export interface Profile360Invoice {
  id: string;
  invoice_number: string;
  total_amount: number;
  paid_amount: number;
  status: string;
  due_date?: string | null;
  source_module?: string;
  created_at: string;
}

export interface Profile360Enrollment {
  batch_id: string;
  batch_name: string;
  grade_level?: string;
  is_active: boolean;
  enrolled_date: string;
}

export interface Profile360Ticket {
  id: string;
  subject: string;
  status: string;
  priority: string;
  created_at: string;
}

export interface Profile360Deal {
  id: string;
  title: string;
  amount: number;
  stage: DealStage;
  expected_close_date?: string | null;
  created_at: string;
}

export interface Profile360Metrics {
  totalBilled: number;
  totalPaid: number;
  outstandingBalance: number;
  openTicketsCount: number;
  activeCoursesCount: number;
  dealsCount: number;
  communicationsCount?: number;
}

export interface Profile360CommLog {
  id: string;
  channel: string;
  direction: string;
  recipient: string;
  sender: string;
  status: string;
  duration_seconds?: number;
  recording_url?: string;
  created_at: string;
}

export interface Profile360Result {
  contact: Contact;
  metrics: Profile360Metrics;
  books: {
    invoices: Profile360Invoice[];
  };
  lms: {
    enrollments: Profile360Enrollment[];
  };
  desk: {
    tickets: Profile360Ticket[];
  };
  crm: {
    deals: Profile360Deal[];
  };
  comms?: {
    logs: Profile360CommLog[];
  };
}
