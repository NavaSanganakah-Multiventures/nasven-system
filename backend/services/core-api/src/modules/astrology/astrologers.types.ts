/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrologer Marketplace — Types & Constants
 */

export type KycStatus = 'PENDING' | 'VERIFIED' | 'REJECTED' | 'SUSPENDED';
export type ConsultationMode = 'video' | 'call' | 'in_person';

export const KYC_STATUSES: readonly KycStatus[] = [
  'PENDING',
  'VERIFIED',
  'REJECTED',
  'SUSPENDED',
];

export const VALID_MODES: readonly ConsultationMode[] = ['video', 'call', 'in_person'];

export const WEEKDAY_LABELS = [
  'रविवार',
  'सोमवार',
  'मंगलवार',
  'बुधवार',
  'गुरुवार',
  'शुक्रवार',
  'शनिवार',
] as const;

export interface AstrologerRow {
  id: string;
  org_id: string;
  user_id: string;
  display_name: string;
  bio: string | null;
  experience_years: number;
  languages: string[];
  specialties: string[];
  kyc_status: KycStatus;
  commission_percent: number | string;
  timezone_offset: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  /** Aggregates present only on discovery/profile reads. */
  avg_rating?: number | string | null;
  review_count?: number | string;
  min_fee_paise?: number | string | null;
}

export interface AstrologerServiceRow {
  id: string;
  org_id: string;
  astrologer_id: string;
  slug: string;
  title: string;
  description: string | null;
  duration_minutes: number;
  fee_paise: number | string;
  currency: string;
  product_code: string | null;
  supported_modes: ConsultationMode[];
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface AstrologerSlotRow {
  id: string;
  org_id: string;
  astrologer_id: string;
  weekday: number;
  start_time: string;
  end_time: string;
  slot_minutes: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface AstrologerReviewRow {
  id: string;
  org_id: string;
  appointment_id: string;
  astrologer_id: string;
  user_id: string | null;
  rating: number;
  comment: string | null;
  is_published: boolean;
  created_at: string;
}

export interface AstrologerTimeOffRow {
  id: string;
  org_id: string;
  astrologer_id: string;
  off_date: string;
  reason: string | null;
  created_at: string;
}

export interface SlotAvailability {
  slot: string;
  available: boolean;
}

export interface AstrologerProfileInput {
  displayName: string;
  bio?: string;
  experienceYears?: number;
  languages?: string[];
  specialties?: string[];
}

export interface AstrologerServiceInput {
  slug?: string;
  title: string;
  description?: string;
  durationMinutes: number;
  feePaise: number;
  currency?: string;
  productCode?: string | null;
  supportedModes: ConsultationMode[];
  sortOrder?: number;
  isActive?: boolean;
}

export interface WeeklySlotInput {
  weekday: number;
  startTime: string;
  endTime: string;
  slotMinutes: number;
}

export interface DiscoveryFilters {
  specialty?: string;
  language?: string;
  maxFeePaise?: number;
  query?: string;
  limit: number;
  offset: number;
}

export interface AdminAstrologerPatch {
  kycStatus?: KycStatus;
  commissionPercent?: number;
  isActive?: boolean;
}
