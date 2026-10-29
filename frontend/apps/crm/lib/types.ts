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
  customFields?: CustomFields;
}

export interface UpdateContactInput {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  leadStatus?: LeadStatus;
  customFields?: CustomFields;
}

export interface AiAnalysisResult {
  leadScore: number;
  qualityTier: 'HOT' | 'WARM' | 'COLD';
  recommendedNextStep: string;
  provider: string;
  latencyMs: number;
}
