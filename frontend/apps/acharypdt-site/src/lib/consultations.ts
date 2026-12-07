// NASVEN central consultation API client.
//
// The Acharya PDT site books into the SAME appointment database as the
// astrology site (astrology_appointments on Neon PostgreSQL, via
// /api/v1/astrology/consultations). There is no local database anymore:
// the old Express + SQLite server (acharya.db) is retired.
//
// API base resolution:
//   1. VITE_NASVEN_API_BASE_URL build-time override (see .env.example)
//   2. localhost development -> http://127.0.0.1:3000/api/v1/astrology
//   3. production -> https://api.nasven.com/api/v1/astrology

export type ConsultationMode = 'video' | 'call' | 'in_person';

export interface ConsultationService {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  duration_minutes: number;
  fee_paise: number;
  supported_modes: ConsultationMode[];
}

export interface SlotAvailability {
  slot: string;
  available: boolean;
}

export interface AppointmentRecord {
  id: string;
  token: string;
  status: string;
  client_name: string;
  preferred_date: string;
  preferred_slot: string;
  source_channel?: string | null;
}

export interface CreateBookingPayload {
  serviceSlug: string;
  clientName: string;
  phone: string;
  email?: string;
  birthDate?: string;
  birthTime?: string;
  birthPlace?: string;
  topic: string;
  consultationMode: ConsultationMode;
  preferredDate: string;
  preferredSlot: string;
  notes?: string;
}

/** Central slot list (backend CONSULTATION_SLOTS). Used only as a fallback
 *  when availability cannot be fetched; the API remains authoritative. */
export const CENTRAL_SLOTS: string[] = [
  '10:00 AM',
  '11:00 AM',
  '12:00 PM',
  '03:00 PM',
  '04:00 PM',
  '05:00 PM',
  '06:00 PM',
  '07:00 PM',
];

function apiBase(): string {
  const override = (import.meta.env.VITE_NASVEN_API_BASE_URL as string | undefined)?.replace(/\/+$/, '');
  if (override) return override;
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host === 'localhost' || host === '127.0.0.1') {
      return 'http://127.0.0.1:3000/api/v1/astrology';
    }
  }
  return 'https://api.nasven.com/api/v1/astrology';
}

interface Envelope<T> {
  success: boolean;
  data?: T;
  message?: string;
  error?: { code?: string; message?: string };
}

async function call<T>(path: string, init?: RequestInit): Promise<Envelope<T>> {
  try {
    const res = await fetch(`${apiBase()}${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    });
    return (await res.json()) as Envelope<T>;
  } catch {
    return {
      success: false,
      error: { code: 'NETWORK_ERROR', message: 'सर्वर से संपर्क नहीं हो सका। कृपया इंटरनेट जांचकर पुनः प्रयास करें।' },
    };
  }
}

export const fetchConsultationServices = () =>
  call<{ services: ConsultationService[]; slots: string[] }>('/consultations/services');

export const fetchSlotAvailability = (date: string) =>
  call<{ date: string; slots: SlotAvailability[] }>(
    `/consultations/availability?date=${encodeURIComponent(date)}`
  );

export const createConsultationBooking = (payload: CreateBookingPayload) =>
  call<{ appointment: AppointmentRecord }>('/consultations', {
    method: 'POST',
    body: JSON.stringify({ ...payload, sourceChannel: 'acharypdt' }),
  });
