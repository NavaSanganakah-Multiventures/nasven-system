// Shared types for NASVEN Consult.

export interface Astrologer {
  id: string;
  display_name: string;
  bio: string | null;
  experience_years: number;
  languages: string[];
  specialties: string[];
  kyc_status: string;
  is_active: boolean;
  avg_rating: number | null;
  review_count: number;
  min_fee_paise: number | null;
  created_at: string;
}

export interface AstrologerService {
  id: string;
  astrologer_id: string;
  slug: string;
  title: string;
  description: string | null;
  duration_minutes: number;
  fee_paise: number;
  currency: string;
  product_code: string | null;
  supported_modes: string[];
}

export interface AstrologerReview {
  id: string;
  rating: number;
  comment: string | null;
  created_at: string;
}

export interface AstrologerDetail {
  astrologer: Astrologer;
  services: AstrologerService[];
  reviews: AstrologerReview[];
}

export interface SlotAvailability {
  slot: string;
  available: boolean;
}

export interface Appointment {
  id: string;
  token: string;
  astrologer_name?: string | null;
  service_title?: string | null;
  client_name: string;
  phone: string;
  preferred_date: string;
  preferred_slot: string;
  consultation_mode: string;
  status: string;
  payment_status: string;
  fee_paise: number;
  meeting_link: string | null;
  astrologer_id?: string | null;
  call_status?: string | null;
  call_started_at?: string | null;
}
