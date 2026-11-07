/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Typed Client API Interface for Vedic Enterprise Operating System (V-OS)
 */

const BASE_URL = '/api/v1/vedic-os';

export interface VedicMuhurta {
  timestamp: string;
  choghadiya: string;
  isAuspicious: boolean;
  horaLord: string;
  tithi: string;
  nakshatra: string;
  recommendedActions: string[];
  restrictedActions: string[];
  suitabilityScore: number;
}

export interface PaninianValidationResult {
  identifier: string;
  type: string;
  isValid: boolean;
  components?: Record<string, string>;
  error?: string;
  parsedInMicroseconds: number;
}

export interface TrigunaProfile {
  id?: string;
  user_id: string;
  sattva_score: number;
  rajas_score: number;
  tamas_score: number;
  dominant_guna: string;
  responsiveness_velocity_ms?: number;
  sample_count?: number;
  last_evaluated_at?: string;
}

export interface VastuCrossAnalytics {
  totalZones: number;
  financialAura: {
    totalRevenue: number;
    financialHealth: string;
  };
  stressIndex: {
    urgentTicketsCount: number;
    highTicketsCount: number;
    stressLevel: string;
  };
  remediationInsights: string[];
  evaluatedAt: string;
}

export const vedicApi = {
  async getCurrentMuhurta(token: string): Promise<{ success: boolean; data?: { muhurta: VedicMuhurta } }> {
    try {
      const res = await fetch(`${BASE_URL}/muhurta/current`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      return await res.json();
    } catch {
      return { success: false };
    }
  },

  async validatePaninian(
    token: string,
    type: 'PAN' | 'GSTIN' | 'CIN',
    identifier: string
  ): Promise<{ success: boolean; data?: PaninianValidationResult; error?: string }> {
    try {
      const res = await fetch(`${BASE_URL}/parser/validate`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ type, identifier }),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  },

  async getTrigunaProfile(
    token: string,
    userId: string
  ): Promise<{ success: boolean; data?: { profile: TrigunaProfile } }> {
    try {
      const res = await fetch(`${BASE_URL}/triguna/profile/${userId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      return await res.json();
    } catch {
      return { success: false };
    }
  },

  async getVastuCrossAnalytics(
    token: string
  ): Promise<{ success: boolean; data?: { analytics: VastuCrossAnalytics } }> {
    try {
      const res = await fetch(`${BASE_URL}/vastu/cross-analytics`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      return await res.json();
    } catch {
      return { success: false };
    }
  },
};

