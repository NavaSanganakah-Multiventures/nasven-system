/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Yagya Ashram Sovereign Portal — Canonical Vedic Data, Services & Helpers
 */

import {
  Flame,
  ShieldCheck,
  Sun,
  Moon,
  Sparkles,
  HeartPulse,
  Coins,
  Crown,
  type LucideIcon,
} from 'lucide-react';
import type { ApiYagyaService } from './api';

export type YagyaCategory = 'daily' | 'health' | 'graha' | 'wealth';
export type YagyaFilter = 'all' | YagyaCategory;

export interface YagyaServiceItem {
  id: string;
  category: YagyaCategory;
  name: string;
  tagline: string;
  shloka: string;
  description: string;
  benefits: string[];
  icon: LucideIcon;
  samagri: string;
  dakshina?: number;
}

export const NAKSHATRAS: readonly string[] = [
  'अश्विनी', 'भरणी', 'कृत्तिका', 'रोहिणी', 'मृगशिरा', 'आर्द्रा', 'पुनर्वसु', 'पुष्य', 'आश्लेषा',
  'मघा', 'पूर्वा फाल्गुनी', 'उत्तरा फाल्गुनी', 'हस्त', 'चित्रा', 'स्वाति', 'विशाखा', 'अनुराधा', 'ज्येष्ठा',
  'मूल', 'पूर्वाषाढ़ा', 'उत्तराषाढ़ा', 'श्रवण', 'धनिष्ठा', 'शतभिषा', 'पूर्वा भाद्रपद', 'उत्तरा भाद्रपद', 'रेवती',
];

export const RASHIS: readonly string[] = [
  'मेष', 'वृषभ', 'मिथुन', 'कर्क', 'सिंह', 'कन्या', 'तुला', 'वृश्चिक', 'धनु', 'मकर', 'कुंभ', 'मीन',
];

export function formatHindiDate(value: string): string {
  if (!value) return '—';
  try {
    return new Intl.DateTimeFormat('hi-IN-u-nu-deva', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'Asia/Kolkata',
    }).format(new Date(`${value}T00:00:00+05:30`));
  } catch {
    return value;
  }
}

export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  agnihotra: Flame,
  mahamrityunjaya: HeartPulse,
  navgrah: Sun,
  gayatri: Sparkles,
  rudrabhishek: ShieldCheck,
  pitrushanti: Moon,
  lakshmi: Coins,
  chandi: Crown,
  daily: Flame,
  health: HeartPulse,
  graha: Sun,
  wealth: Coins,
};

export function getServiceIcon(id: string, category: string): LucideIcon {
  return CATEGORY_ICONS[id] || CATEGORY_ICONS[category] || Flame;
}

export const CANONICAL_SERVICES: YagyaServiceItem[] = [
  {
    id: 'agnihotra',
    category: 'daily',
    name: 'नित्य दैनिक अग्निहोत्र',
    tagline: 'गृह-शांति व पर्यावरण शुद्धि का श्रेष्ठतम साधन',
    shloka: 'अग्नये स्वाहा इदं अग्नये न मम। प्रजापतये स्वाहा इदं प्रजापतये न मम॥',
    description: 'सूर्योदय एवं सूर्यास्त के समय गाय के शुद्ध घृत, अक्षत एवं समिधा द्वारा संपन्न वैदिक हविष्य।',
    benefits: ['गृह में सकारात्मक ऊर्जा का संचार', 'वातावरण से विषाक्तता का नाश', 'मानसिक शांति व तनाव मुक्ति'],
    icon: Flame,
    samagri: 'देशी गाय का घृत, पलाश/आम की समिधा, अक्षत, गुग्गल',
    dakshina: 501,
  },
  {
    id: 'mahamrityunjaya',
    category: 'health',
    name: 'महामृत्युंजय महायज्ञ',
    tagline: 'असाध्य रोग निवारण व दीर्घायु प्रदायक अनुष्ठान',
    shloka: 'त्र्यम्बकं यजामहे सुगन्धिं पुष्टिवर्धनम्। उर्वारुकमिव बन्धनान्मृत्योर्मुक्षीय मामृतात्॥',
    description: 'भगवान शिव के महामृत्युंजय मंत्र के सवा लाख या एकादश सहस्र जप के साथ पूर्ण आहुति महायज्ञ।',
    benefits: ['अकाल मृत्यु भय से मुक्ति', 'गंभीर व्याधि एवं रोगों में शांति', 'स्वास्थ्य एवं जीवन-शक्ति में वृद्धि'],
    icon: HeartPulse,
    samagri: 'दूर्वा, गिलोय, काले तिल, शुद्ध घृत, बेलपत्र',
    dakshina: 5100,
  },
  {
    id: 'navgrah',
    category: 'graha',
    name: 'नवग्रह शांति महायज्ञ',
    tagline: 'ग्रह दोष निवारण व जीवन में अनुकूलता',
    shloka: 'ब्रह्मा मुरारिस्त्रिपुरान्तकारी भानुः शशी भूमिसुतो बुधश्च। गुरुश्च शुक्रः शनिराहुकेतवः...',
    description: 'सूर्य से लेकर केतु तक नौ ग्रहों की प्रसन्नता हेतु वैदिक मंत्रों से समिधा व हविष्य आहुति।',
    benefits: ['दशा-अंतर्दशा के कुप्रभावों से मुक्ति', 'व्यापार व आजीविका में उन्नति', 'पारिवारिक सुख व सौहार्द'],
    icon: Sun,
    samagri: 'अर्क, ढाक, खैर, अपामार्ग, पीपल, शमी समिधा',
    dakshina: 3100,
  },
  {
    id: 'gayatri',
    category: 'daily',
    name: 'गायत्री महायज्ञ एवं दीक्षा',
    tagline: 'मेधा, आत्मबल एवं दिव्य चेतना का जागरण',
    shloka: 'ॐ भूर्भुवः स्वः तत्सवितुर्वरेण्यं भर्गो देवस्य धीमहि धियो यो नः प्रचोदयात्॥',
    description: 'वेदमाता गायत्री के पावन मंत्रों द्वारा आत्मशुद्धि, संस्कार एवं ज्ञान की प्राप्ति का महायज्ञ।',
    benefits: ['बुद्धि एवं विवेक का परिष्कार', 'पापों एवं कुसंस्कारों का क्षय', 'आत्मिक ऊर्जा व आत्मबल संवर्धन'],
    icon: Sparkles,
    samagri: 'कमलगट्टा, केसर, कस्तूरी, अष्टगंध, गोघृत',
    dakshina: 2100,
  },
  {
    id: 'rudrabhishek',
    category: 'health',
    name: 'एकादश रुद्राभिषेक व यज्ञ',
    tagline: 'महादेव की कृपा से सर्व-बाधा विमुक्ति',
    shloka: 'नमस्ते रुद्र मन्यव उतो त इषवे नमः। बाहुभ्यामुत ते नमः॥',
    description: 'रुद्राष्टाध्यायी के वैदिक मन्त्रोच्चार सहित पञ्चामृत अभिषेक एवं महारुद्र आहुति क्रम।',
    benefits: ['सर्व शत्रु व भय का शमन', 'मनोवांछित कामनाओं की पूर्ति', 'अलौकिक शिवानुग्रह की प्राप्ति'],
    icon: ShieldCheck,
    samagri: 'दुग्ध, मधु, इक्षुरस, भस्म, श्वेत चंदन',
    dakshina: 3500,
  },
  {
    id: 'pitrushanti',
    category: 'graha',
    name: 'पितृ शांति एवं कालसर्प यज्ञ',
    tagline: 'पूर्वजों का आशीर्वाद एवं कुल-वंश वृद्धि',
    shloka: 'ॐ देवताभ्यः पितृभ्यश्च महायोगिभ्य एव च। नमः स्वाहायै स्वधायै नित्यमेव नमो नमः॥',
    description: 'पितृ ऋण मुक्ति, अतृप्त आत्माओं की सद्गति एवं कालसर्प दोष शमन हेतु विशेष विधि-विधान।',
    benefits: ['पितरों का दिव्य आशीष', 'संतान एवं वंश वृद्धि में आने वाली बाधाओं का शमन', 'गृह-क्लेश की समाप्ति'],
    icon: Moon,
    samagri: 'जौ, काले तिल, कुश, दक्षिणाभिमुख आहुति द्रव्य',
    dakshina: 4100,
  },
  {
    id: 'lakshmi',
    category: 'wealth',
    name: 'श्री सूक्त एवं कनकधारा लक्ष्मी महायज्ञ',
    tagline: 'स्थिर लक्ष्मी, व्यापार-वृद्धि एवं दारिद्रय नाश',
    shloka: 'ॐ हिरण्यवर्णां हरिणीं सुवर्णरजतस्रजाम्। चन्द्रां हिरण्मयीं लक्ष्मीं जातवेदो म आवह॥',
    description: 'ऋग्वैदिक श्री सूक्त एवं कनकधारा स्तोत्र द्वारा महालक्ष्मी एवं कुबेर की आराधना।',
    benefits: ['व्यापार में अप्रत्याशित लाभ', 'ऋण-मुक्ति एवं धन संचय', 'गृह में ऐश्वर्य व मंगल का वास'],
    icon: Coins,
    samagri: 'कमल पुष्प, मखाना, खीर, श्वेत तिल, केसर, शुद्ध गोघृत',
    dakshina: 5100,
  },
  {
    id: 'chandi',
    category: 'wealth',
    name: 'दुर्गा शतचंडी महायज्ञ',
    tagline: 'दुर्गा सप्तशती संपुट पाठ सहित सर्व-कष्ट निवारण',
    shloka: 'सर्वमङ्गलमाङ्गल्ये शिवे सर्वार्थसाधिके। शरण्ये त्र्यम्बके गौरि नारायणि नमोऽस्तु ते॥',
    description: 'आदिशक्ति भगवती के ७०० श्लोकों के संपुट आहुति सहित राष्ट्र एवं कुल कल्याण महायज्ञ।',
    benefits: ['असाध्य संकटों से तत्काल मुक्ति', 'मुकदमे व विवादों में विजय', 'सर्वतोभावेन रक्षा कवच'],
    icon: Crown,
    samagri: 'लाल चंदन, जायफल, जावित्री, लौंग, सुपाड़ी, रक्त पुष्प',
    dakshina: 11000,
  },
];

export function mapApiServicesToItems(apiServices: ApiYagyaService[]): YagyaServiceItem[] {
  if (!apiServices || apiServices.length === 0) return CANONICAL_SERVICES;
  return apiServices.map((s) => ({
    id: s.id,
    category: s.category,
    name: s.name,
    tagline: s.tagline,
    shloka: s.shloka,
    description: s.description,
    benefits: Array.isArray(s.benefits) ? s.benefits : [],
    samagri: s.samagri,
    dakshina: s.dakshina,
    icon: getServiceIcon(s.id, s.category),
  }));
}
