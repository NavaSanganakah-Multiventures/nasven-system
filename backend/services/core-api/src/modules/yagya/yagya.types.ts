/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Yagya Ashram Module — Domain Types & Data Contracts
 */

export interface YagyaServiceItem {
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

export interface CreateSankalpInput {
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
  userId?: string;
}

export interface YagyaSankalpRecord {
  id: string;
  token: string;
  user_id: string | null;
  full_name: string;
  parent_name: string;
  gotra: string;
  nakshatra: string | null;
  rashi: string | null;
  yagya_id: string;
  yagya_name?: string;
  sankalp_date: string;
  phone: string;
  purpose: string | null;
  address: string | null;
  status: string;
  created_at: string;
}

export interface CreateDonationInput {
  donorName: string;
  donorPhone?: string;
  donorEmail?: string;
  amount: number;
  sevaType: string;
  paymentMethod?: string;
  utrNumber?: string;
}

export interface YagyaTestimonialItem {
  id: string;
  name: string;
  location: string;
  yagya_name: string;
  quote: string;
  impact: string;
  rating: number;
}
