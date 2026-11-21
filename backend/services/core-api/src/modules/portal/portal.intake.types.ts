/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal — Intake Types & Default Field Schema (P1) · Rule 12, Rule 16 §1
 */
export const INTAKE_SCHEMA_VERSION = 1;

export const INTAKE_PLAN_CODES = ['UDGAM', 'UDYAM', 'UTTARAYAN'] as const;
export type IntakePlanCode = (typeof INTAKE_PLAN_CODES)[number];

export const INTAKE_RESPONSE_STATUSES = ['SUBMITTED', 'APPROVED', 'NEEDS_INFO'] as const;
export type IntakeResponseStatus = (typeof INTAKE_RESPONSE_STATUSES)[number];

export interface IntakeField {
  key: string;
  label: string;
  required: boolean;
  type?: 'text' | 'email' | 'phone' | 'number' | 'date' | 'select' | 'file' | 'textarea';
}

export interface IntakeSection {
  key: string;
  title: string;
  fields: IntakeField[];
}

/** Sections the client must fill before work can start (see scope doc, page 2). */
export const DEFAULT_INTAKE_SCHEMA: IntakeSection[] = [
  {
    key: 'org',
    title: 'संस्था / व्यक्ति',
    fields: [
      { key: 'legal_name', label: 'कानूनी नाम', required: true },
      { key: 'trade_name', label: 'व्यापार का नाम', required: false },
      { key: 'address', label: 'पूरा पता', required: true, type: 'textarea' },
      { key: 'gstin', label: 'GSTIN', required: false },
      { key: 'pan', label: 'PAN', required: false },
      { key: 'contact_person', label: 'संपर्क व्यक्ति', required: true },
      { key: 'mobile', label: 'मोबाइल', required: true, type: 'phone' },
      { key: 'email', label: 'ईमेल', required: true, type: 'email' },
      { key: 'whatsapp', label: 'WhatsApp नंबर', required: true, type: 'phone' },
    ],
  },
  {
    key: 'plan',
    title: 'प्लान व ऐड-ऑन',
    fields: [
      { key: 'plan_code', label: 'चुना हुआ प्लान', required: true, type: 'select' },
      { key: 'addons', label: 'जोड़े जाने वाले ऐड-ऑन', required: false, type: 'textarea' },
    ],
  },
  {
    key: 'content',
    title: 'सामग्री',
    fields: [
      { key: 'logo', label: 'लोगो (फ़ाइल या लिंक)', required: true, type: 'file' },
      { key: 'brand_colors', label: 'ब्रांड रंग', required: false },
      { key: 'text_hi', label: 'टेक्स्ट (हिंदी)', required: false, type: 'textarea' },
      { key: 'text_en', label: 'टेक्स्ट (अंग्रेज़ी)', required: false, type: 'textarea' },
      { key: 'old_website', label: 'पुरानी वेबसाइट का लिंक', required: false },
    ],
  },
  {
    key: 'domain',
    title: 'डोमेन व होस्टिंग',
    fields: [
      { key: 'domain_name', label: 'डोमेन नाम', required: true },
      { key: 'registrar_login', label: 'रजिस्ट्रार लॉगिन (या हमें खरीदने दें)', required: false },
      { key: 'cloudflare_account', label: 'Cloudflare खाता है?', required: false, type: 'select' },
      { key: 'dns_owner', label: 'DNS किसके पास है', required: false },
    ],
  },
  {
    key: 'access',
    title: 'एक्सेस',
    fields: [
      { key: 'whatsapp_business', label: 'WhatsApp Business नंबर / Meta खाता', required: false },
      { key: 'gateway_kyc', label: 'पेमेंट गेटवे KYC (PAN व बैंक)', required: false },
      { key: 'play_store', label: 'Play Store खाता', required: false },
      { key: 'analytics', label: 'Analytics / Search Console', required: false },
    ],
  },
  {
    key: 'work',
    title: 'काम-विशेष',
    fields: [
      { key: 'products', label: 'प्रोडक्ट सूची (Excel फ़ॉर्मैट)', required: false, type: 'file' },
      { key: 'services', label: 'सेवा सूची', required: false, type: 'textarea' },
      { key: 'school_details', label: 'स्कूल: बोर्ड, कक्षाएँ, फीस हेड, छात्र व स्टाफ सूची, TC प्रारूप', required: false, type: 'textarea' },
      { key: 'crm_stages', label: 'CRM: पाइपलाइन चरण व हैंडओवर नियम', required: false, type: 'textarea' },
    ],
  },
  {
    key: 'approval',
    title: 'अनुमोदन',
    fields: [
      { key: 'decision_maker', label: 'निर्णय लेने वाले का नाम व मोबाइल', required: true },
      { key: 'feedback_sla', label: 'फ़ीडबैक 48 घंटे में — स्वीकार?', required: true, type: 'select' },
    ],
  },
  {
    key: 'billing',
    title: 'बिलिंग',
    fields: [
      { key: 'billing_address', label: 'बिलिंग पता', required: true, type: 'textarea' },
      { key: 'billing_gstin', label: 'बिलिंग GSTIN', required: false },
      { key: 'purchase_order', label: 'खरीद आदेश (संस्थान हो तो)', required: false },
      { key: 'advance_amount', label: 'एडवांस राशि', required: false, type: 'number' },
    ],
  },
];

/** Row shape of portal_intake_responses (migration 0047). */
export interface PortalIntakeResponseRow {
  id: string; org_id: string; plan_code: string; schema_version: number;
  project_id: string | null; submitted_by: string | null;
  payload: Record<string, unknown>; status: string;
  review_note: string | null; reviewed_at: string | null;
  created_at: string; updated_at: string;
}

export function toPublicResponse(row: PortalIntakeResponseRow) {
  return {
    id: row.id,
    planCode: row.plan_code,
    schemaVersion: row.schema_version,
    projectId: row.project_id,
    payload: row.payload,
    status: row.status,
    reviewNote: row.review_note,
    reviewedAt: row.reviewed_at,
    submittedBy: row.submitted_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
/** Returns the keys of required fields missing (or empty) in the payload. */
export function missingRequiredFields(schema: IntakeSection[], payload: Record<string, unknown>): string[] {
  const missing: string[] = [];
  for (const section of schema) {
    for (const field of section.fields) {
      if (!field.required) continue;
      const value = payload?.[field.key];
      if (value === undefined || value === null || String(value).trim() === '') {
        missing.push(field.key);
      }
    }
  }
  return missing;
}
