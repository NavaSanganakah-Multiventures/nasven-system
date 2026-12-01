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
    tagline: 'सूर्योदय-सूर्यास्त अनुशासन व सात्विक चेतना अभ्यास',
    shloka: 'अग्नये स्वाहा इदं अग्नये न मम। प्रजापतये स्वाहा इदं प्रजापतये न मम॥',
    description: 'सूर्योदय एवं सूर्यास्त के समय पारंपरिक वैदिक अग्निहोत्र विधि, मंत्रोच्चार एवं कुण्ड-ज्यामिति का शास्त्रीय परिचय।',
    benefits: ['गृह में सकारात्मक सात्विक वातावरण की भावना', 'दैनिक अनुशासन एवं प्रकृति-कृतज्ञता बोध', 'मानसिक शांति व एकाग्रता अभ्यास'],
    icon: Flame,
    samagri: 'देशी गाय का घृत, पलाश/आम की समिधा, अक्षत, गुग्गल',
    dakshina: 501,
  },
  {
    id: 'mahamrityunjaya',
    category: 'health',
    name: 'महामृत्युंजय मंत्र अनुष्ठान',
    tagline: 'वैदिक रुद्र मंत्र एवं आध्यात्मिक संबल अध्ययन विधान',
    shloka: 'त्र्यम्बकं यजामहे सुगन्धिं पुष्टिवर्धनम्। उर्वारुकमिव बन्धनान्मृत्योर्मुक्षीय मामृतात्॥',
    description: 'भगवान शिव के महामृत्युंजय मंत्र के सवा लाख या एकादश सहस्र जप एवं वैदिक आहुति विधि का शास्त्रीय विधान।',
    benefits: ['मानसिक धैर्य एवं आंतरिक संबल', 'वैदिक शिव-संकल्प मंत्र अनुशीलन', 'सात्विक आध्यात्मिक जीवनशैली प्रेरणा'],
    icon: HeartPulse,
    samagri: 'दूर्वा, गिलोय, काले तिल, शुद्ध घृत, बेलपत्र',
    dakshina: 5100,
  },
  {
    id: 'navgrah',
    category: 'graha',
    name: 'नवग्रह शांति एवं खगोल अध्ययन',
    tagline: 'नवग्रह वैदिक मंत्र परंपरा एवं अनुकूल आचरण',
    shloka: 'ब्रह्मा मुरारिस्त्रिपुरान्तकारी भानुः शशी भूमिसुतो बुधश्च। गुरुश्च शुक्रः शनिराहुकेतवः...',
    description: 'सूर्य से लेकर केतु तक नौ खगोलीय पिंडों के वैदिक स्तवन व परंपरागत समिधा-आहुति विधान का परिचय।',
    benefits: ['खगोलीय दशा चक्र का शास्त्रीय बोध', 'नियमित कर्म व आजीविका अनुशासन', 'पारिवारिक सुख व सौहार्द भावना'],
    icon: Sun,
    samagri: 'अर्क, ढाक, खैर, अपामार्ग, पीपल, शमी समिधा',
    dakshina: 3100,
  },
  {
    id: 'gayatri',
    category: 'daily',
    name: 'गायत्री महामंत्र एवं स्वाध्याय',
    tagline: 'मेधा, आत्मबल एवं दिव्य चेतना का जागरण',
    shloka: 'ॐ भूर्भुवः स्वः तत्सवितुर्वरेण्यं भर्गो देवस्य धीमहि धियो यो नः प्रचोदयात्॥',
    description: 'वेदमाता गायत्री के पावन मंत्रों द्वारा आत्मशुद्धि, संस्कार एवं ज्ञान की प्राप्ति का वैदिक अध्ययन।',
    benefits: ['बुद्धि एवं विवेक का परिष्कार', 'संस्कार एवं सात्विक वृत्ति का विकास', 'आत्मिक ऊर्जा व आत्मबल संवर्धन'],
    icon: Sparkles,
    samagri: 'कमलगट्टा, केसर, अष्टगंध, गोघृत',
    dakshina: 2100,
  },
  {
    id: 'rudrabhishek',
    category: 'health',
    name: 'एकादश रुद्राभिषेक विधान',
    tagline: 'रुद्राष्टाध्यायी पाठ एवं आध्यात्मिक शांति अभ्यास',
    shloka: 'नमस्ते रुद्र मन्यव उतो त इषवे नमः। बाहुभ्यामुत ते नमः॥',
    description: 'शुक्ल यजुर्वेद की रुद्राष्टाध्यायी के मन्त्रोच्चार एवं पारंपरिक अभिषेक क्रम का शास्त्रीय परिचय।',
    benefits: ['भय एवं मानसिक अस्थिरता से विराम', 'सकारात्मक संकल्प-शक्ति का विकास', 'वैदिक शिवोपासना परंपरा का बोध'],
    icon: ShieldCheck,
    samagri: 'दुग्ध, मधु, इक्षुरस, भस्म, श्वेत चंदन',
    dakshina: 3500,
  },
  {
    id: 'pitrushanti',
    category: 'graha',
    name: 'पितृ तर्पण एवं कृतज्ञता विधान',
    tagline: 'पूर्वज स्मरण, तर्पण एवं कुल-परंपरा संस्कार',
    shloka: 'ॐ देवताभ्यः पितृभ्यश्च महायोगिभ्य एव च। नमः स्वाहायै स्वधायै नित्यमेव नमो नमः॥',
    description: 'वैदिक पितृ-तर्पण, श्राद्ध संस्कार तथा पूर्वजों के प्रति कृतज्ञता व्यक्त करने की शास्त्रीय पद्धति।',
    benefits: ['पितृ परंपरा के प्रति कृतज्ञता बोध', 'पारिवारिक एकता एवं संस्कार संरक्षण', 'गृह-सौहार्द की भावना'],
    icon: Moon,
    samagri: 'जौ, काले तिल, कुश, दक्षिणाभिमुख आहुति द्रव्य',
    dakshina: 4100,
  },
  {
    id: 'lakshmi',
    category: 'wealth',
    name: 'श्री सूक्त एवं धर्मयुक्त पुरुषार्थ',
    tagline: 'ऋग्वैदिक श्री सूक्त स्वाध्याय एवं सात्विक समृद्धि भाव',
    shloka: 'ॐ हिरण्यवर्णां हरिणीं सुवर्णरजतस्रजाम्। चन्द्रां हिरण्मयीं लक्ष्मीं जातवेदो म आवह॥',
    description: 'ऋग्वैदिक श्री सूक्त एवं कनकधारा स्तोत्र के दार्शनिक अर्थ तथा धर्मसम्मत उद्यम-भावना का अध्ययन।',
    benefits: ['सकारात्मक कार्य-निष्ठा व संयम', 'आर्थिक अनुशासन एवं मानसिक स्पष्टता', 'गृह में सौहार्द व मंगल भावना'],
    icon: Coins,
    samagri: 'कमल पुष्प, मखाना, श्वेत तिल, केसर, शुद्ध गोघृत',
    dakshina: 5100,
  },
  {
    id: 'chandi',
    category: 'wealth',
    name: 'दुर्गा सप्तशती परायण विधान',
    tagline: '७०० श्लोकों का पारंपरिक पाठ एवं राष्ट्र-मंगल भावना',
    shloka: 'सर्वमङ्गलमाङ्गल्ये शिवे सर्वार्थसाधिके। शरण्ये त्र्यम्बके गौरि नारायणि नमोऽस्तु ते॥',
    description: 'मार्कण्डेय पुराण के दुर्गा सप्तशती पाठ क्रम, उच्चारण नियम एवं आध्यात्मिक शक्ति-साधना का परिचय।',
    benefits: ['साहस, विवेक एवं मानसिक संतुलन', 'सामाजिक सद्भाव एवं संयम', 'आध्यात्मिक अनुशासन एवं संकल्प बल'],
    icon: Crown,
    samagri: 'लाल चंदन, जायफल, जावित्री, लौंग, सुपाड़ी, रक्त पुष्प',
    dakshina: 11000,
  },
];

const LEGACY_YAGYA_CLAIM_REGEX =
  /(असाध्य रोग|गंभीर व्याधि|अकाल मृत्यु|ऋण[- ]?मुक्ति|अप्रत्याशित लाभ|मुकदमे|दारिद्रय|तत्काल मुक्ति|संतान सुख|आरोग्य एवं दीर्घायु)/;

const STRICT_MEDICAL_MIRACLE_REGEX =
  /(असाध्य रोग|गंभीर व्याधि|अकाल मृत्यु|तत्काल मुक्ति|चमत्कार)/;

export function mapApiServicesToItems(apiServices: ApiYagyaService[]): YagyaServiceItem[] {
  if (!apiServices || apiServices.length === 0) return CANONICAL_SERVICES;
  const sanitized = apiServices
    .map((s): YagyaServiceItem | null => {
      const canonical = CANONICAL_SERVICES.find((c) => c.id === s.id);
      const benefits = Array.isArray(s.benefits) ? s.benefits : [];
      const combinedText = [s.name, s.tagline, s.description, ...benefits].join(' ');
      if (canonical && LEGACY_YAGYA_CLAIM_REGEX.test(combinedText)) {
        return canonical;
      }
      if (!canonical && STRICT_MEDICAL_MIRACLE_REGEX.test(combinedText)) {
        return null;
      }
      return {
        id: s.id,
        category: s.category,
        name: s.name,
        tagline: s.tagline,
        shloka: s.shloka,
        description: s.description,
        benefits,
        samagri: s.samagri,
        dakshina: s.dakshina,
        icon: getServiceIcon(s.id, s.category),
      };
    })
    .filter((item): item is YagyaServiceItem => item !== null);
  return sanitized.length > 0 ? sanitized : CANONICAL_SERVICES;
}
