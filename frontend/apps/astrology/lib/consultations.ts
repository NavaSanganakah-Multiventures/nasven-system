// Astrology NASA — Consultancy & Appointment Booking API client.

import { astroCall } from './api-client';
import type { CreatedOrder } from './billing';

export type ConsultationMode = 'video' | 'call' | 'in_person';
export type AppointmentStatus = 'PENDING' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED';
export type AppointmentPaymentStatus = 'FREE' | 'PENDING' | 'PAID' | 'REFUNDED';

export interface ConsultationService {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  duration_minutes: number;
  fee_paise: number;
  currency: string;
  product_code: string | null;
  supported_modes: ConsultationMode[];
}

export interface SlotAvailability {
  slot: string;
  available: boolean;
}

export interface AppointmentRecord {
  id: string;
  token: string;
  service_id: string | null;
  astrologer_id?: string | null;
  astrologer_service_id?: string | null;
  astrologer_name?: string | null;
  astrologer_service_title?: string | null;
  service_slug?: string | null;
  service_title?: string | null;
  duration_minutes?: number | null;
  product_code?: string | null;
  client_name: string;
  phone: string;
  email: string | null;
  birth_date: string | null;
  birth_time: string | null;
  birth_place: string | null;
  topic: string;
  consultation_mode: ConsultationMode;
  source_channel?: string | null;
  preferred_date: string;
  preferred_slot: string;
  notes: string | null;
  fee_paise: number;
  currency: string;
  payment_status: AppointmentPaymentStatus;
  status: AppointmentStatus;
  meeting_link: string | null;
  admin_notes: string | null;
  created_at: string;
}

export interface CreateAppointmentPayload {
  serviceSlug?: string;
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
  sourceChannel?: 'astrology' | 'acharypdt';
  preferredDate: string;
  preferredSlot: string;
  notes?: string;
}

export const fetchConsultationServices = () =>
  astroCall<{ services: ConsultationService[]; slots: string[] }>(
    '/consultations/services',
    {},
    'public'
  );

export const fetchSlotAvailability = (date: string) =>
  astroCall<{ date: string; slots: SlotAvailability[] }>(
    `/consultations/availability?date=${encodeURIComponent(date)}`,
    {},
    'public'
  );

// create / track / checkout / verify are guest-capable handlers on the PRODUCT
// router, so they use `optional`: product base always, bearer attached only
// when signed in (which links the booking to the account). `auto` would send
// logged-out visitors to the public calculation namespace, where these routes
// do not exist (404) — guest booking and token tracking were broken that way.
export const createConsultationBooking = (payload: CreateAppointmentPayload) =>
  astroCall<{ appointment: AppointmentRecord }>(
    '/consultations',
    { method: 'POST', body: JSON.stringify(payload) },
    'optional'
  );

export const trackConsultationBooking = (token: string, phoneLast4?: string) => {
  const qs = phoneLast4 ? `?phoneLast4=${encodeURIComponent(phoneLast4)}` : '';
  return astroCall<{ appointment: AppointmentRecord }>(
    `/consultations/track/${encodeURIComponent(token.trim())}${qs}`,
    {},
    'optional'
  );
};

export const listMyConsultations = () =>
  astroCall<{ appointments: AppointmentRecord[] }>('/consultations/mine', {}, 'bearer');

export const createConsultationCheckout = (id: string, token: string) =>
  astroCall<CreatedOrder>(
    `/consultations/${encodeURIComponent(id)}/checkout`,
    { method: 'POST', body: JSON.stringify({ token }) },
    'optional'
  );

export const verifyConsultationPayment = (
  id: string,
  payload: {
    token: string;
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  }
) =>
  astroCall<{ appointment: AppointmentRecord }>(
    `/consultations/${encodeURIComponent(id)}/verify-payment`,
    { method: 'POST', body: JSON.stringify(payload) },
    'optional'
  );

export const listAdminConsultations = (status = 'ALL') =>
  astroCall<{ appointments: AppointmentRecord[] }>(
    `/consultations/admin?status=${encodeURIComponent(status)}`,
    {},
    'bearer'
  );

export const updateAdminConsultation = (
  id: string,
  patch: {
    status?: AppointmentStatus;
    preferredDate?: string;
    preferredSlot?: string;
    meetingLink?: string;
    adminNotes?: string;
  }
) =>
  astroCall<{ appointment: AppointmentRecord }>(
    `/consultations/admin/${encodeURIComponent(id)}`,
    { method: 'PATCH', body: JSON.stringify(patch) },
    'bearer'
  );
