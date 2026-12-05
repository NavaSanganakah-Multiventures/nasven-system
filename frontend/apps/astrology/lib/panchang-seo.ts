import type { Metadata } from 'next';
import { buildPageMetadata, type IstDateInfo } from '@/lib/seo';
import type { PanchangResult } from '@/lib/types';
import type { AdvancedMuhurtaData } from '@/lib/server-daily';

export interface PanchangFaqItem {
  question: string;
  answer: string;
}

export function formatIstTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(iso));
}

function range(start?: string, end?: string): string {
  if (!start || !end) return '—';
  return `${formatIstTime(start)} – ${formatIstTime(end)}`;
}

export function buildPanchangMetadata({
  ist,
  panchang,
  muhurat,
}: {
  ist: IstDateInfo;
  panchang: PanchangResult | null;
  muhurat: AdvancedMuhurtaData | null;
}): Metadata {
  const tithi = panchang?.tithi.name;
  const nakshatra = panchang?.nakshatra.name;
  const rahu = muhurat?.timings?.rahuKaal;
  const sunrise = panchang?.dailyTiming?.sunrise;
  const sunset = panchang?.dailyTiming?.sunset;

  const title = panchang
    ? `आज का पंचांग ${ist.hindiDate} — ${tithi} तिथि, ${nakshatra} नक्षत्र`
    : `आज का पंचांग ${ist.hindiDate} — तिथि, नक्षत्र, योग, करण`;

  const description = [
    `${ist.hindiDate} (${ist.weekdayHindi}) का शुद्ध वैदिक पंचांग — ${tithi ?? 'तिथि'}, ${nakshatra ?? 'नक्षत्र'} नक्षत्र।`,
    rahu ? `राहुकाल ${range(rahu.start, rahu.end)}।` : '',
    sunrise && sunset ? `सूर्योदय ${formatIstTime(sunrise)}, सूर्यास्त ${formatIstTime(sunset)}।` : '',
    'योग, करण, चौघड़िया व शुभ मुहूर्त।',
  ]
    .filter(Boolean)
    .join(' ');

  return buildPageMetadata({
    title,
    description,
    path: '/tools/panchang',
    keywords: [
      'Aaj ka Panchang',
      'आज का पंचांग',
      'Daily Panchang',
      `${ist.hindiDate} पंचांग`,
      tithi ? `${tithi} तिथि` : 'तिथि नक्षत्र',
      nakshatra ? `${nakshatra} नक्षत्र` : 'नक्षत्र',
      'Rahu Kaal Today',
      'राहुकाल',
      'Abhijit Muhurat',
    ],
  });
}

export function buildPanchangFaqs(
  panchang: PanchangResult | null,
  muhurat: AdvancedMuhurtaData | null
): PanchangFaqItem[] {
  const tithi = panchang
    ? `${panchang.tithi.name} (${panchang.tithi.paksha})`
    : 'आज की तिथि पंचांग गणना से ज्ञात होती है';
  const nakshatra = panchang
    ? `${panchang.nakshatra.name} नक्षत्र, भोग ${panchang.nakshatra.percentage}`
    : 'आज का नक्षत्र पंचांग गणना से ज्ञात होता है';
  const rahu = muhurat?.timings?.rahuKaal
    ? range(muhurat.timings.rahuKaal.start, muhurat.timings.rahuKaal.end)
    : 'स्थानीय सूर्योदय-सूर्यास्त के आधार पर गणना की जाती है';
  const abhijit = muhurat?.timings?.abhijitMuhurta
    ? range(muhurat.timings.abhijitMuhurta.start, muhurat.timings.abhijitMuhurta.end)
    : 'सूर्योदय से सूर्यास्त के मध्य की गणना से ज्ञात होता है';
  const sunTimes = panchang
    ? `सूर्योदय ${formatIstTime(panchang.dailyTiming.sunrise)} और सूर्यास्त ${formatIstTime(panchang.dailyTiming.sunset)} (भारतीय मानक समय)।`
    : 'सूर्योदय और सूर्यास्त स्थान के अक्षांश-देशांतर से गणना किए जाते हैं।';

  return [
    {
      question: 'आज की तिथि क्या है?',
      answer: `आज ${tithi} है। तिथि चंद्रमा और सूर्य के देशांतर अंतर से निकलती है और लगभग 24 घंटे में एक तिथि बढ़ती है।`,
    },
    {
      question: 'आज का नक्षत्र कौन सा है?',
      answer: `आज ${nakshatra} है। चंद्रमा जिस नक्षत्र क्षेत्र में होता है, वही उस दिन का नक्षत्र कहलाता है।`,
    },
    {
      question: 'आज राहुकाल कब है?',
      answer: `आज का राहुकाल ${rahu} (भारतीय मानक समय) है। राहुकाल में नए शुभ कार्य आरंभ न करने की परंपरा है।`,
    },
    {
      question: 'आज अभिजीत मुहूर्त कब है?',
      answer: `आज अभिजीत मुहूर्त ${abhijit} है। यह मध्याह्न के आसपास का शुभ काल है, बुधवार को इसे कुछ परंपराओं में वर्जित माना जाता है।`,
    },
    {
      question: 'आज सूर्योदय और सूर्यास्त कब हैं?',
      answer: sunTimes,
    },
  ];
}

export function buildPanchangFaqJsonLd(
  faqs: PanchangFaqItem[]
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer,
      },
    })),
  };
}
