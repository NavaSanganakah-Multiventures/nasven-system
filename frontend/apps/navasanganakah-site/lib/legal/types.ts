/**
 * Shared shapes for the legal pages of the NavaSanganakah official site.
 * Every legal document is bilingual (en + hi) so the same route serves both
 * locales without a separate dictionary file.
 */

export type Lang = 'en' | 'hi';

export interface Bilingual {
  en: string;
  hi: string;
}

export interface LegalSection {
  heading: Bilingual;
  body: Bilingual[];
}

export interface LegalDoc {
  /** URL segment: /[lang]/legal/<slug> */
  slug: string;
  title: Bilingual;
  summary: Bilingual;
  /** ISO date of the last substantive revision. */
  updated: string;
  sections: LegalSection[];
}

export function pick(value: Bilingual, lang: Lang): string {
  return lang === 'hi' ? value.hi : value.en;
}

/**
 * Single source of truth for the registered particulars. Every legal page,
 * invoice line and footer block must read from here so the CIN-registered
 * address never drifts between pages.
 */
export const COMPANY = {
  legalName: 'NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED',
  brand: 'Nasven',
  cin: 'U62011MP2026OPC087708',
  nic: '62011',
  dpiit: 'DIPP291795',
  address:
    'C/O Dheerendra Tripathi, Ward No. 02, Gindorhaat, Biaora, Rajgarh, Madhya Pradesh 465677, India',
  addressHi:
    'सी/ओ धीरेंद्र त्रिपाठी, वार्ड नं. 02, गिंदौरहाट, ब्यावरा, राजगढ़ - 465677, मध्य प्रदेश, भारत',
  email: 'info@navasanganakah.com',
  phone: '+91-9669509950',
  hours: 'Monday to Sunday, 09:00–16:00 IST',
  jurisdiction: 'Biaora, District Rajgarh, Madhya Pradesh',
} as const;
