// Astrologer self-service portal APIs (/astrologers/me/*).
// Same backend as the public marketplace, but Bearer-authenticated.

import { apiCall } from './api-client';
import type { Astrologer, AstrologerService } from './types';

export type KycStatus = 'PENDING' | 'VERIFIED' | 'REJECTED' | 'SUSPENDED';
export type ConsultationMode = 'call' | 'video' | 'in_person';
export type AppointmentStatus = 'PENDING' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED';

export interface WeeklyWindow {
  weekday: number;
  startTime: string;
  endTime: string;
  slotMinutes: number;
}

export interface TimeOffEntry {
  id?: string;
  offDate: string;
  reason?: string | null;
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
}

export interface PortalAppointment {
  id: string;
  token: string;
  client_name: string;
  phone: string;
  email: string | null;
  topic: string | null;
  notes: string | null;
  birth_date: string | null;
  birth_time: string | null;
  birth_place: string | null;
  preferred_date: string;
  preferred_slot: string;
  consultation_mode: string;
  status: AppointmentStatus;
  payment_status: string;
  meeting_link: string | null;
  astrologer_service_title: string | null;
}

// --------------------------------------------------------------------- profile

export const fetchMyAstrologerProfile = () =>
  apiCall<{ astrologer: Astrologer | null }>('/astrologers/me', {}, 'bearer');

export const saveMyAstrologerProfile = (payload: AstrologerProfilePayload) =>
  apiCall<{ astrologer: Astrologer }>('/astrologers/me', {
    method: 'PUT',
    body: JSON.stringify(payload),
  }, 'bearer');

// -------------------------------------------------------------------- services

export const listMyAstrologerServices = () =>
  apiCall<{ services: AstrologerService[] }>('/astrologers/me/services', {}, 'bearer');

export const createMyAstrologerService = (payload: AstrologerServicePayload) =>
  apiCall<{ service: AstrologerService }>('/astrologers/me/services', {
    method: 'POST',
    body: JSON.stringify(payload),
  }, 'bearer');

export const updateMyAstrologerService = (id: string, payload: AstrologerServicePayload) =>
  apiCall<{ service: AstrologerService }>(`/astrologers/me/services/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  }, 'bearer');

export const deleteMyAstrologerService = (id: string) =>
  apiCall<unknown>(`/astrologers/me/services/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  }, 'bearer');

// ------------------------------------------------------- weekly availability

export const fetchMyAstrologerSlots = () =>
  apiCall<{ slots: Array<WeeklyWindow & { id: string }> }>('/astrologers/me/slots', {}, 'bearer');

export const saveMyAstrologerSlots = (slots: WeeklyWindow[]) =>
  apiCall<{ slots: Array<WeeklyWindow & { id: string }> }>('/astrologers/me/slots', {
    method: 'PUT',
    body: JSON.stringify({ slots }),
  }, 'bearer');

// --------------------------------------------------------------------- time-off

export const fetchMyAstrologerTimeOff = () =>
  apiCall<{ timeOff: Array<{ id: string; off_date: string; reason: string | null }> }>(
    '/astrologers/me/time-off', {}, 'bearer'
  );

export const saveMyAstrologerTimeOff = (timeOff: TimeOffEntry[]) =>
  apiCall<{ timeOff: Array<{ id: string; off_date: string; reason: string | null }> }>(
    '/astrologers/me/time-off', {
      method: 'PUT',
      body: JSON.stringify({ timeOff }),
    }, 'bearer'
  );

// ----------------------------------------------------------------- appointments

export const listMyAstrologerAppointments = (status = 'ALL') =>
  apiCall<{ appointments: PortalAppointment[] }>(
    `/astrologers/me/appointments?status=${encodeURIComponent(status)}`, {}, 'bearer'
  );

export const updateMyAstrologerAppointment = (
  id: string,
  status: 'CONFIRMED' | 'COMPLETED' | 'CANCELLED'
) =>
  apiCall<{ appointment: PortalAppointment }>(
    `/astrologers/me/appointments/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }, 'bearer'
  );
