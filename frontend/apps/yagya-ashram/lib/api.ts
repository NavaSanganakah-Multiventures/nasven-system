/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Sovereign Yagya Ashram Frontend API Client
 * Connects directly to core-api backend with graceful zero-downtime offline fallbacks.
 */

const API_BASE =
  process.env.NEXT_PUBLIC_CORE_API_URL ||
  (typeof window !== 'undefined' && window.location.hostname === 'localhost'
    ? 'http://localhost:3000'
    : 'https://api.nasven.com');

export interface ApiYagyaService {
  id: string;
  name: string;
  tagline: string;
  category: 'daily' | 'health' | 'graha' | 'wealth';
  shloka: string;
  description: string;
  benefits: string[];
  samagri: string;
  dakshina: number;
  sort_order: number;
}

export interface SubmitSankalpPayload {
  fullName: string;
  parentName: string;
  gotra: string;
  nakshatra?: string;
  rashi?: string;
  yagyaId: string;
  sankalpDate: string;
  phone: string;
  purpose?: string;
  address?: string;
}

export interface SankalpResponseData {
  id: string;
  token: string;
  full_name: string;
  parent_name: string;
  gotra: string;
  nakshatra: string | null;
  rashi: string | null;
  yagya_id: string;
  yagya_name: string;
  sankalp_date: string;
  phone: string;
  purpose: string | null;
  address: string | null;
  status: string;
  created_at: string;
}

export interface SubmitDonationPayload {
  donorName: string;
  donorPhone?: string;
  donorEmail?: string;
  amount: number;
  sevaType: string;
  paymentMethod?: string;
  utrNumber?: string;
}

export interface ApiTestimonial {
  id: string;
  name: string;
  location: string;
  yagya_name: string;
  quote: string;
  impact: string;
  rating: number;
}

export async function fetchYagyaServices(): Promise<ApiYagyaService[]> {
  try {
    const res = await fetch(`${API_BASE}/api/v1/yagya/services`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      next: { revalidate: 60 },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    if (json.success && Array.isArray(json.data) && json.data.length > 0) {
      return json.data;
    }
    return [];
  } catch (err) {
    console.warn('[YagyaAshram] Backend API unavailable, using canonical fallback:', err);
    return [];
  }
}

export async function submitYagyaSankalp(
  payload: SubmitSankalpPayload
): Promise<{ success: boolean; data?: SankalpResponseData; error?: string }> {
  try {
    const res = await fetch(`${API_BASE}/api/v1/yagya/sankalp`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (json.success && json.data) {
      return { success: true, data: json.data };
    }
    return {
      success: false,
      error: json.error?.message || 'संकल्प पंजीकरण विफल रहा। कृपया पुनः प्रयास करें।',
    };
  } catch (err: any) {
    return {
      success: false,
      error: 'सर्वर से संपर्क स्थापित नहीं हो सका। कृपया इंटरनेट जांचें।',
    };
  }
}

export async function submitSevaDonation(
  payload: SubmitDonationPayload
): Promise<{ success: boolean; data?: any; error?: string }> {
  try {
    const res = await fetch(`${API_BASE}/api/v1/yagya/donations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (json.success && json.data) {
      return { success: true, data: json.data };
    }
    return { success: false, error: json.error?.message || 'सहयोग विवरण दर्ज नहीं हो सका।' };
  } catch (err: any) {
    return { success: false, error: 'सर्वर से संपर्क नहीं हो सका।' };
  }
}

export async function fetchYagyaTestimonials(): Promise<ApiTestimonial[]> {
  try {
    const res = await fetch(`${API_BASE}/api/v1/yagya/testimonials`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      next: { revalidate: 60 },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    if (json.success && Array.isArray(json.data) && json.data.length > 0) {
      return json.data;
    }
    return [];
  } catch {
    return [];
  }
}
