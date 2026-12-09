/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology Consultancy & Appointment Booking — Types & Constants
 */

export type ConsultationMode = 'video' | 'call' | 'in_person';
export type AppointmentStatus = 'PENDING' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED';
export type AppointmentPaymentStatus = 'FREE' | 'PENDING' | 'PAID' | 'REFUNDED';

export const CONSULTATION_SLOTS = [
  '10:00 AM',
  '11:00 AM',
  '12:00 PM',
  '03:00 PM',
  '04:00 PM',
  '05:00 PM',
  '06:00 PM',
  '07:00 PM',
] as const;

export const VALID_CONSULTATION_MODES: readonly ConsultationMode[] = ['video', 'call', 'in_person'];

/**
 * Frontends that book into the shared appointment table. 'acharypdt' is the
 * Acharya Pandit Dheerendra Tripathi site (www.acharypdt.com); both sites use
 * this one database since migration 0063.
 */
export const APPOINTMENT_SOURCE_CHANNELS = ['astrology', 'acharypdt'] as const;
export type AppointmentSourceChannel = (typeof APPOINTMENT_SOURCE_CHANNELS)[number];
export const VALID_APPOINTMENT_STATUSES: readonly AppointmentStatus[] = [
  'PENDING',
  'CONFIRMED',
  'COMPLETED',
  'CANCELLED',
];

export interface ConsultationServiceRow {
  id: string;
  org_id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  duration_minutes: number;
  fee_paise: number;
  currency: string;
  product_code: string | null;
  supported_modes: ConsultationMode[];
  sort_order: number;
  is_active: boolean;
}

export interface AppointmentRow {
  id: string;
  org_id: string;
  service_id: string | null;
  astrologer_id?: string | null;
  astrologer_service_id?: string | null;
  astrologer_name?: string | null;
  astrologer_service_title?: string | null;
  service_slug?: string | null;
  service_title?: string | null;
  duration_minutes?: number | null;
  product_code?: string | null;
  user_id: string | null;
  order_id: string | null;
  token: string;
  client_name: string;
  phone: string;
  email: string | null;
  birth_date: string | null;
  birth_time: string | null;
  birth_place: string | null;
  latitude: number | null;
  longitude: number | null;
  timezone_offset: number | null;
  topic: string;
  consultation_mode: ConsultationMode;
  source_channel: AppointmentSourceChannel;
  preferred_date: string;
  preferred_slot: string;
  notes: string | null;
  fee_paise: number;
  currency: string;
  payment_status: AppointmentPaymentStatus;
  status: AppointmentStatus;
  meeting_link: string | null;
  admin_notes: string | null;
  confirmed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateAppointmentInput {
  userId?: string | null;
  serviceSlug?: string;
  /** When set together with astrologerServiceId, the booking uses the marketplace path. */
  astrologerId?: string;
  astrologerServiceId?: string;
  clientName: string;
  phone: string;
  email?: string;
  birthDate?: string;
  birthTime?: string;
  birthPlace?: string;
  latitude?: number;
  longitude?: number;
  timezoneOffset?: number;
  topic: string;
  consultationMode: ConsultationMode;
  sourceChannel?: AppointmentSourceChannel;
  preferredDate: string;
  preferredSlot: string;
  notes?: string;
}

export interface AdminUpdateAppointmentInput {
  status?: AppointmentStatus;
  preferredDate?: string;
  preferredSlot?: string;
  meetingLink?: string;
  adminNotes?: string;
}
