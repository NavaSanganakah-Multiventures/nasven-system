import { apiCall } from './api-client';
import type { Astrologer, AstrologerDetail, SlotAvailability, Appointment } from './types';

// ---------------------------------------------------------------------
// Discovery & profiles (public)
// ---------------------------------------------------------------------

export const listAstrologers = (params: Record<string, string | number> = {}) => {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') qs.set(key, String(value));
  }
  const suffix = qs.toString();
  return apiCall<{ astrologers: Astrologer[]; limit: number; offset: number }>(
    `/astrologers${suffix ? `?${suffix}` : ''}`,
    {},
    'public'
  );
};

export const fetchAstrologer = (id: string) =>
  apiCall<AstrologerDetail>(`/astrologers/${encodeURIComponent(id)}`, {}, 'public');

export const fetchAvailability = (id: string, date: string) =>
  apiCall<{ date: string; weekday: number; slots: SlotAvailability[] }>(
    `/astrologers/${encodeURIComponent(id)}/availability?date=${encodeURIComponent(date)}`,
    {},
    'public'
  );

// ---------------------------------------------------------------------
// Booking (guest — sends client details directly)
// ---------------------------------------------------------------------

export interface BookingPayload {
  astrologerId: string;
  astrologerServiceId: string;
  clientName: string;
  phone: string;
  email?: string;
  topic: string;
  consultationMode: string;
  preferredDate: string;
  preferredSlot: string;
  notes?: string;
  birthDate?: string;
  birthTime?: string;
  birthPlace?: string;
}

export const createBooking = (payload: BookingPayload) =>
  apiCall<{ appointment: Appointment }>('/consultations', {
    method: 'POST',
    body: JSON.stringify(payload),
  }, 'optional');

// ---------------------------------------------------------------------
// My appointments (logged-in users)
// ---------------------------------------------------------------------

export const listMyAppointments = (status = 'ALL') =>
  apiCall<{ appointments: Appointment[] }>(
    `/consultations/mine?status=${encodeURIComponent(status)}`,
    {},
    'bearer'
  );

export const trackAppointment = (token: string, phoneLast4?: string) => {
  const qs = phoneLast4 ? `?phoneLast4=${encodeURIComponent(phoneLast4)}` : '';
  return apiCall<{ appointment: Appointment }>(
    `/consultations/track/${encodeURIComponent(token.trim())}${qs}`,
    {},
    'optional'
  );
};

// ---------------------------------------------------------------------
// Reviews (logged-in users, on completed appointments)
// ---------------------------------------------------------------------

export const submitReview = (appointmentId: string, rating: number, comment?: string) =>
  apiCall<{ review: unknown }>('/astrologers/reviews', {
    method: 'POST',
    body: JSON.stringify({ appointmentId, rating, comment }),
  }, 'bearer');
