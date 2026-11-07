/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Navasanganakah Vedic Enterprise Operating System (V-OS)
 * Core Type Definitions: Kaal-Jnana, Triguna, Vastu & Paninian Parser
 * Rule 12 compliant: Sub-250 lines modular types file.
 */

// 1. Kaal-Jnana & Muhurta Types
export type ChoghadiyaType =
  | 'AMRIT' // Highly Auspicious (Nectar)
  | 'SHUBH' // Highly Auspicious (Good Fortune)
  | 'LABH'  // Highly Auspicious (Profit/Gain)
  | 'CHAR'  // Neutral / Good for Travel & Velocity (Mobile)
  | 'ROG'   // Inauspicious (Disease/Discord)
  | 'KAAL'  // Inauspicious (Loss/Delay)
  | 'UDVEG'; // Inauspicious (Agitation/Anxiety)

export type HoraLord = 'SURYA' | 'CHANDRA' | 'MANGAL' | 'BUDHA' | 'GURU' | 'SHUKRA' | 'SHANI';

export interface InstantMuhurtaResult {
  timestamp: string;
  choghadiya: ChoghadiyaType;
  isAuspicious: boolean;
  horaLord: HoraLord;
  tithi: string;
  nakshatra: string;
  recommendedActions: string[];
  restrictedActions: string[];
  suitabilityScore: number; // 0 to 100
}

export interface EnterpriseMuhurtaRecord {
  id: string;
  org_id: string;
  action_type: string;
  reference_id: string | null;
  choghadiya: ChoghadiyaType;
  tithi: string | null;
  nakshatra: string | null;
  hora_lord: HoraLord;
  is_auspicious: boolean;
  calculated_at: string;
  created_at: string;
}

// 2. Samkhya Tri-Guna Psychometrics Types
export type GunaType = 'SATTVA' | 'RAJAS' | 'TAMAS';

export interface UserTrigunaProfile {
  id: string;
  org_id: string;
  user_id: string;
  sattva_score: number;
  rajas_score: number;
  tamas_score: number;
  dominant_guna: GunaType;
  responsiveness_velocity_ms: number;
  audit_accuracy_rate: number;
  task_completion_rate: number;
  sample_count: number;
  last_evaluated_at: string;
  created_at: string;
  updated_at: string;
}

export interface TrigunaTelemetryInput {
  userId: string;
  responseLatencyMs: number;
  isAccurate: boolean;
  completedOnTime: boolean;
  taskType: 'STRATEGIC_AUDIT' | 'URGENT_SALES' | 'ROUTINE_OPS';
}

export interface TaskAllocationRecommendation {
  userId: string;
  dominantGuna: GunaType;
  suitabilityPercentage: number;
  rationale: string;
}

// 3. Vastu Shastra Spatial Types
export type VastuDirection =
  | 'ISHANYA'   // North-East (Water/Mind)
  | 'PURVA'     // East (Solar/Growth)
  | 'AGNEYA'    // South-East (Fire/Energy/Cash)
  | 'DAKSHIN'   // South (Mars/Legal)
  | 'NAIRRITYA' // South-West (Earth/Stability/Owner)
  | 'PASHCHIM'  // West (Saturn/Gains)
  | 'VAYAVYA'   // North-West (Air/Movement/Sales)
  | 'UTTAR'     // North (Mercury/Kubera/Treasury)
  | 'BRAHMASTHAN'; // Center (Ether/Void)

export type VastuElement = 'WATER' | 'FIRE' | 'EARTH' | 'AIR' | 'ETHER';

export interface VastuZoneRecord {
  id: string;
  org_id: string;
  name: string;
  direction: VastuDirection;
  element: VastuElement;
  primary_activity: string;
  occupants_count: number;
  energy_score: number;
  remediation_notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateVastuZoneInput {
  name: string;
  direction: VastuDirection;
  element: VastuElement;
  primaryActivity: string;
  occupantsCount?: number;
  remediationNotes?: string;
}

// 4. Paninian Grammar & Parser Types
export type CorporateIdentifierType = 'GSTIN' | 'PAN' | 'TAN' | 'CIN';

export interface PaninianValidationResult {
  identifier: string;
  type: CorporateIdentifierType;
  isValid: boolean;
  components: Record<string, string>;
  errorReason?: string;
  parsedInMicroseconds: number;
}

