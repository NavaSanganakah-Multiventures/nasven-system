// Astrologer Marketplace API client (discovery, portal & admin).

import { astroCall } from './api-client';
import type { AppointmentRecord, AppointmentStatus, ConsultationMode } from './consultations';

export type KycStatus = 'PENDING' | 'VERIFIED' | 'REJECTED' | 'SUSPENDED';

export interface Astrologer {
  id: string;
  user_id: string;
  display_name: string;
  bio: string | null;
  experience_years: number;
  languages: string[];
  specialties: string[];
  kyc_status: KycStatus;
  commission_percent: number;
  timezone_offset: number;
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
  supported_modes: ConsultationMode[];
  sort_order: number;
  is_active: boolean;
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

export interface WeeklyWindow {
  weekday: number;
  startTime: string;
  endTime: string;
  slotMinutes: number;
}

export interface AstrologerProfilePayload {
  displayName: string;
  bio?: string;
  experienceYears?: number;
  languages?: string[];
  specialties?: string[];
}

export interface AstrologerServicePayload {
  title: string;
  description?: string;
  durationMinutes: number;
  feePaise: number;
  supportedModes: ConsultationMode[];
  currency?: string;
  productCode?: string | null;
  sortOrder?: number;
  isActive?: boolean;
}

export interface DiscoveryParams {
  specialty?: string;
  language?: string;
  maxFeePaise?: number;
  q?: string;
  limit?: number;
  offset?: number;
}

function queryString(params: Record<string, string | number | undefined>): string {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') qs.set(key, String(value));
  }
  const text = qs.toString();
  return text ? `?${text}` : '';
}

export const listAstrologers = (params: DiscoveryParams = {}) =>
  astroCall<{ astrologers: Astrologer[]; limit: number; offset: number }>(
    `/astrologers${queryString(params as Record<string, string | number | undefined>)}`,
    {},
    'public'
  );

export const fetchAstrologerDetail = (id: string) =>
  astroCall<AstrologerDetail>(`/astrologers/${encodeURIComponent(id)}`, {}, 'public');

export const fetchAstrologerAvailability = (id: string, date: string) =>
  astroCall<{ date: string; weekday: number; slots: SlotAvailability[] }>(
    `/astrologers/${encodeURIComponent(id)}/availability?date=${encodeURIComponent(date)}`,
    {},
    'public'
  );

// ---------------------------------------------------------------------------
// Astrologer portal (Bearer)
// ---------------------------------------------------------------------------

export const fetchMyAstrologerProfile = () =>
  astroCall<{ astrologer: Astrologer | null }>('/astrologers/me', {}, 'bearer');

export const saveMyAstrologerProfile = (payload: AstrologerProfilePayload) =>
  astroCall<{ astrologer: Astrologer }>(
    '/astrologers/me',
    { method: 'PUT', body: JSON.stringify(payload) },
    'bearer'
  );

export const listMyAstrologerServices = () =>
  astroCall<{ services: AstrologerService[] }>('/astrologers/me/services', {}, 'bearer');

export const createMyAstrologerService = (payload: AstrologerServicePayload) =>
  astroCall<{ service: AstrologerService }>(
    '/astrologers/me/services',
    { method: 'POST', body: JSON.stringify(payload) },
    'bearer'
  );

export const updateMyAstrologerService = (id: string, payload: AstrologerServicePayload) =>
  astroCall<{ service: AstrologerService }>(
    `/astrologers/me/services/${encodeURIComponent(id)}`,
    { method: 'PATCH', body: JSON.stringify(payload) },
    'bearer'
  );

export const deleteMyAstrologerService = (id: string) =>
  astroCall<{ id: string }>(
    `/astrologers/me/services/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
    'bearer'
  );

export const fetchMyAstrologerSlots = () =>
  astroCall<{ slots: Array<WeeklyWindow & { id: string; is_active: boolean }> }>(
    '/astrologers/me/slots',
    {},
    'bearer'
  );

export const saveMyAstrologerSlots = (slots: WeeklyWindow[]) =>
  astroCall<{ slots: Array<WeeklyWindow & { id: string; is_active: boolean }> }>(
    '/astrologers/me/slots',
    { method: 'PUT', body: JSON.stringify({ slots }) },
    'bearer'
  );

// ---------------------------------------------------------------------------
// Time off (date-specific holidays)
// ---------------------------------------------------------------------------

export interface TimeOffEntry {
  id?: string;
  offDate: string;
  reason?: string | null;
}

export const fetchMyAstrologerTimeOff = () =>
  astroCall<{ timeOff: Array<{ id: string; off_date: string; reason: string | null }> }>(
    '/astrologers/me/time-off',
    {},
    'bearer'
  );

export const saveMyAstrologerTimeOff = (timeOff: TimeOffEntry[]) =>
  astroCall<{ timeOff: Array<{ id: string; off_date: string; reason: string | null }> }>(
    '/astrologers/me/time-off',
    { method: 'PUT', body: JSON.stringify({ timeOff }) },
    'bearer'
  );

export const listMyAstrologerAppointments = (status = 'ALL') =>
  astroCall<{ appointments: AppointmentRecord[] }>(
    `/astrologers/me/appointments?status=${encodeURIComponent(status)}`,
    {},
    'bearer'
  );

export const updateMyAstrologerAppointment = (id: string, status: AppointmentStatus) =>
  astroCall<{ appointment: AppointmentRecord }>(
    `/astrologers/me/appointments/${encodeURIComponent(id)}`,
    { method: 'PATCH', body: JSON.stringify({ status }) },
    'bearer'
  );

// ---------------------------------------------------------------------------
// Reviews (yajaman)
// ---------------------------------------------------------------------------

export const submitAstrologerReview = (payload: {
  appointmentId: string;
  rating: number;
  comment?: string;
}) =>
  astroCall<{
    review: {
      id: string;
      appointment_id: string;
      astrologer_id: string;
      rating: number;
      comment: string | null;
      is_published: boolean;
    };
  }>('/astrologers/reviews', { method: 'POST', body: JSON.stringify(payload) }, 'bearer');

// ---------------------------------------------------------------------------
// Superadmin
// ---------------------------------------------------------------------------

export interface AdminAstrologerReview {
  id: string;
  astrologer_id: string;
  astrologer_name: string;
  appointment_id: string;
  appointment_token: string;
  user_id: string | null;
  rating: number;
  comment: string | null;
  is_published: boolean;
  created_at: string;
}

export const listAdminAstrologers = (status = 'ALL') =>
  astroCall<{ astrologers: Astrologer[] }>(
    `/astrologers/admin?status=${encodeURIComponent(status)}`,
    {},
    'bearer'
  );

export const listAdminAstrologerReviews = (params: { astrologerId?: string; published?: boolean } = {}) => {
  const qs = new URLSearchParams();
  if (params.astrologerId) qs.set('astrologerId', params.astrologerId);
  if (params.published !== undefined) qs.set('published', String(params.published));
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return astroCall<{ reviews: AdminAstrologerReview[] }>(
    `/astrologers/admin/reviews${suffix}`,
    {},
    'bearer'
  );
};

export const updateAdminAstrologerReview = (id: string, isPublished: boolean) =>
  astroCall<{ review: AdminAstrologerReview }>(
    `/astrologers/admin/reviews/${encodeURIComponent(id)}`,
    { method: 'PATCH', body: JSON.stringify({ isPublished }) },
    'bearer'
  );

export const updateAdminAstrologer = (
  id: string,
  patch: { kycStatus?: KycStatus; commissionPercent?: number; isActive?: boolean }
) =>
  astroCall<{ astrologer: Astrologer }>(
    `/astrologers/admin/${encodeURIComponent(id)}`,
    { method: 'PATCH', body: JSON.stringify(patch) },
    'bearer'
  );
