import type { Metadata } from 'next';
import { buildPageMetadata, getIstDateInfo, getSiteUrl } from '@/lib/seo';

export interface ToolSeoEntry {
  slug: string;
  title: string;
  description: string;
  keywords: string[];
  isDaily: boolean;
}

export const TOOL_SEO_REGISTRY: Record<string, ToolSeoEntry> = {
  panchang: {
    slug: 'panchang',
    isDaily: true,
    title: 'आज का पंचांग — तिथि, नक्षत्र, योग, सूर्योदय',
    description: 'तिथि, नक्षत्र, योग, करण, वार, सूर्योदय, सूर्यास्त, चंद्रोदय और चंद्रास्त की शुद्ध दृक्-गणित दैनिक पंचांग गणना।',
    keywords: ['Aaj ka Panchang', 'आज का पंचांग', 'Daily Panchang', 'Tithi Nakshatra Today', 'Vedic Panchang'],
  },
  choghadiya: {
    slug: 'choghadiya',
    isDaily: true,
    title: 'आज का चौघड़िया, होरा व राहुकाल',
    description: 'दिन व रात्रि के अमृत, शुभ, लाभ, चर चौघड़िया, 24 होरा, अभिजीत मुहूर्त, राहुकाल एवं ब्रह्म मुहूर्त का सटीक समय।',
    keywords: ['Aaj ka Choghadiya', 'आज का चौघड़िया', 'Rahukaal Today', 'Abhijit Muhurat', 'Hora Timings'],
  },
  muhurat: {
    slug: 'muhurat',
    isDaily: true,
    title: 'विवाह मुहूर्त एवं शुभ लग्न पंचांग गणना',
    description: 'वर-वधु की राशि अनुसार खरमास, भद्रा, तारा/चंद्र शुद्धि और शुभ विवाह लग्न मुहूर्त की शास्त्रीय खोज।',
    keywords: ['Vivah Muhurat', 'विवाह मुहूर्त', 'Shubh Muhurat Today', 'Marriage Muhurat Calculator'],
  },
  ephemeris: {
    slug: 'ephemeris',
    isDaily: true,
    title: 'आज का एफेमेरिस — दैनिक ग्रह स्पष्ट व वक्री गति',
    description: 'नवग्रहों के दैनिक स्पष्ट अंश, विषुव वृत्त देशांतर, पृथ्वी से दूरी (AU) एवं वक्री/मार्गी गति का खगोलीय डेटा।',
    keywords: ['Daily Ephemeris', 'Aaj ke Grah', 'Planetary Positions Today', 'Vedic Ephemeris'],
  },
  transit: {
    slug: 'transit',
    isDaily: true,
    title: 'आज का ग्रह गोचर व सौर संक्रांति काल गणना',
    description: 'सूर्य व अन्य ग्रहों का वर्तमान राशि-नक्षत्र गोचर, संक्रांति समय एवं लग्न/चंद्र से गोचर फल विश्लेषण।',
    keywords: ['Aaj ka Gochar', 'Planetary Transit Today', 'Sankranti Calendar', 'Vedic Gochar'],
  },
  weather: {
    slug: 'weather',
    isDaily: true,
    title: 'वैदिक मौसम व मेघ गर्भ सप्त नाड़ी चक्र',
    description: 'रोहिणी निवास, मेघ गर्भ एवं सप्त नाड़ी चक्र के आधार पर पारंपरिक वैदिक वर्षा व मौसम संभावना गणना।',
    keywords: ['Vedic Weather', 'Sapt Nadi Chakra', 'वैदिक मौसम पंचांग'],
  },
  report: {
    slug: 'report',
    isDaily: false,
    title: 'सम्पूर्ण जन्मपत्रिका PDF रिपोर्ट',
    description: 'लग्न चक्र, नवमांश, महादशा, शुभ योग, अष्टकवर्ग एवं पारंपरिक जन्मपत्रिका की पूर्ण PDF रिपोर्ट।',
    keywords: ['Kundli PDF', 'Janampatri PDF', 'सम्पूर्ण जन्मपत्रिका'],
  },
  astro: {
    slug: 'astro',
    isDaily: false,
    title: 'जन्म कुंडली, ग्रह स्पष्ट, षड्बल व भाव चलित चक्र',
    description: 'दृक्-गणित से लग्न कुंडली, D1-D60 SVG चक्र, ग्रह बल (षड्बल) एवं भाव चलित की ऑनलाइन गणना।',
    keywords: ['Free Kundli', 'Janam Kundli Online', 'Shadbala', 'Bhavachalit'],
  },
  varga: {
    slug: 'varga',
    isDaily: false,
    title: 'षोडशवर्ग चार्ट (D1–D60) — नवमांश कुंडली',
    description: 'होरा (D2), द्रेष्काण (D3), नवमांश (D9), दशमांश (D10) सहित सभी 16 विभागीय वर्ग कुंडलियों का विश्लेषण।',
    keywords: ['Shodashvarga', 'Navamsha D9', 'Dashamsha D10', 'षोडशवर्ग'],
  },
  ashtakavarga: {
    slug: 'ashtakavarga',
    isDaily: false,
    title: 'अष्टकवर्ग (SAV / BAV) — 12 भाव बिंदु तालिका',
    description: 'सर्वाष्टकवर्ग (SAV) एवं सप्त-ग्रह भिन्नाष्टकवर्ग (BAV) बिंदु गणना और गोचर बल विश्लेषण।',
    keywords: ['Ashtakavarga', 'Sarvashtakavarga', 'अष्टकवर्ग गणना'],
  },
  yogas: {
    slug: 'yogas',
    isDaily: false,
    title: 'राजयोग, धनयोग, मांगलिक व कालसर्प विश्लेषण',
    description: 'पंचमहापुरुष योग, गजकेसरी, राजयोग, मांगलिक दोष, कालसर्प व पितृदोष की शास्त्रीय कुंडली जाँच।',
    keywords: ['Rajyoga Calculator', 'Manglik Dosha', 'Kaal Sarp Dosh', 'वैदिक योग'],
  },
  sadesati: {
    slug: 'sadesati',
    isDaily: false,
    title: 'शनि साढ़े साती व ढैया चक्र गणना',
    description: 'आपकी जन्म चंद्र राशि पर शनि की साढ़े साती के तीनों चरण, कंटक/अष्टम शनि ढैया और प्रारंभ-समाप्ति तिथियां।',
    keywords: ['Shani Sade Sati', 'शनि साढ़े साती', 'Dhaiya Calculator'],
  },
  dasha: {
    slug: 'dasha',
    isDaily: false,
    title: 'विम्शोत्तरी, अष्टोत्तरी व योगिनी दशा गणना',
    description: 'महादशा, अंतर्दशा, प्रत्यंतर, सूक्ष्म व प्राण दशा — 5 स्तरों की सटीक वैदिक दशा समय-सारणी।',
    keywords: ['Vimshottari Dasha', 'Yogini Dasha', 'विम्शोत्तरी दशा'],
  },
  'kp-jaimini': {
    slug: 'kp-jaimini',
    isDaily: false,
    title: 'के.पी. (KP) सिस्टम व जैमिनी ज्योतिष गणना',
    description: 'कृष्णमूर्ति पद्धति सब-लॉर्ड, जैमिनी चर कारक, आत्मकारक (AK) और आरूढ़ पद (AL) विश्लेषण।',
    keywords: ['KP Astrology', 'Jaimini Karaka', 'Atmakaraka', 'Arudha Lagna'],
  },
  varshphal: {
    slug: 'varshphal',
    isDaily: false,
    title: 'ताजिक वर्षफल — वार्षिक सौर वापसी कुंडली',
    description: 'जन्म सूर्य की वार्षिक वापसी पर मुन्था, वर्षेश, ताजिक योग और 16 सहम की वार्षिक भविष्य गणना।',
    keywords: ['Varshphal', 'Tajika Annual Chart', 'ताजिक वर्षफल'],
  },
  lalkitab: {
    slug: 'lalkitab',
    isDaily: false,
    title: 'लाल किताब कुंडली चक्र व ग्रह फलित अध्ययन',
    description: 'कालपुरुष सिद्धांत पर आधारित लाल किताब भाव, अंधा-सोया-पाप ग्रह एवं पारंपरिक अध्ययन।',
    keywords: ['Lal Kitab Kundli', 'लाल किताब कुंडली'],
  },
  bnn: {
    slug: 'bnn',
    isDaily: false,
    title: 'भृगु नंदी नाड़ी (BNN) ज्योतिष गणना',
    description: 'जन्म-तिथि आधारित नाड़ी ग्रह युति, गुरु आयु प्रगति चक्र एवं करियर-विवाह नाड़ी विश्लेषण।',
    keywords: ['Bhrigu Nandi Nadi', 'BNN Astrology', 'भृगु नंदी नाड़ी'],
  },
  prashna: {
    slug: 'prashna',
    isDaily: false,
    title: 'तात्कालिक प्रश्न कुंडली एवं काल-विधान विश्लेषण',
    description: 'प्रश्न पूछे जाने के समय की लग्न कुंडली, होरा व मुहूर्त संकेतों के आधार पर शास्त्रीय प्रश्न विश्लेषण।',
    keywords: ['Prashna Kundli', 'Horary Astrology', 'प्रश्न कुंडली'],
  },
  matchmaking: {
    slug: 'matchmaking',
    isDaily: false,
    title: 'अष्टकूट कुंडली मिलान — 36 गुण व नाड़ी-भकूट जाँच',
    description: 'वर-वधु की अष्टकूट 36 गुण मिलान तालिका, मांगलिक मिलान, भकूट-नाड़ी परिहार व गहन सिनेस्ट्री।',
    keywords: ['Kundli Milan', 'Gun Milan 36', 'Ashtakoot Matchmaking', 'कुंडली मिलान'],
  },
  numerology: {
    slug: 'numerology',
    isDaily: false,
    title: 'वैदिक अंक ज्योतिष — मूलांक, भाग्यांक व नामांक',
    description: 'जन्म तिथि और नाम के आधार पर मूलांक, भाग्यांक, मित्र-शत्रु अंक और संख्यात्मक स्वभाव विश्लेषण।',
    keywords: ['Vedic Numerology', 'Mulank Bhagyank', 'अंक ज्योतिष'],
  },
  reverse: {
    slug: 'reverse',
    isDaily: false,
    title: 'नष्ट जातक — ग्रहों से जन्म काल खोज',
    description: 'ज्ञात ग्रह राशियों के आधार पर संभावित जन्म तिथि एवं काल खोजने की शास्त्रीय विपरीत खगोलीय प्रणाली।',
    keywords: ['Nashta Jatak', 'Reverse Birth Time', 'विपरीत गणना'],
  },
};

export function isDailyTool(slug: string): boolean {
  return Boolean(TOOL_SEO_REGISTRY[slug]?.isDaily);
}

export function buildToolMetadata(slug: string): Metadata {
  const entry = TOOL_SEO_REGISTRY[slug];
  if (!entry) {
    return buildPageMetadata({
      title: 'वैदिक ज्योतिष उपकरण',
      description: 'NASVEN Jyotish शास्त्रीय वैदिक ज्योतिष गणना उपकरण।',
      path: `/tools/${slug}`,
    });
  }
  const { hindiDate, weekdayHindi } = getIstDateInfo();
  // Keep the date in the description (useful for daily queries) but not in the
  // title, so titles stay within the recommended 30-60 character range.
  const title = entry.title;
  const description = entry.isDaily
    ? `${hindiDate} (${weekdayHindi}) — ${entry.description}`
    : entry.description;

  // Keep the brand suffix for titles that fit with it; drop it (absolute)
  // only when title + suffix would exceed 60 graphemes. Grapheme counting
  // (not .length) keeps Devanagari combining marks from inflating the count.
  const graphemeCount = (s: string) =>
    [...new Intl.Segmenter('hi', { granularity: 'grapheme' }).segment(s)].length;
  const absoluteTitle = graphemeCount(title) + graphemeCount(' | NASVEN Jyotish') > 60;
  return buildPageMetadata({
    title,
    description,
    path: `/tools/${slug}`,
    keywords: entry.keywords,
    absoluteTitle,
  });
}

export function buildToolJsonLd(slug: string): Record<string, unknown> {
  const entry = TOOL_SEO_REGISTRY[slug];
  const siteUrl = getSiteUrl();
  const url = `${siteUrl}/tools/${slug}`;
  const displayName = entry?.title ?? 'वैदिक ज्योतिष उपकरण';
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebApplication',
        name: displayName,
        url,
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: 'All',
        inLanguage: 'hi-IN',
        description: entry?.description ?? 'NASVEN Jyotish शास्त्रीय वैदिक ज्योतिष गणना उपकरण।',
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'मुख्य पृष्ठ', item: `${siteUrl}/` },
          { '@type': 'ListItem', position: 2, name: 'सभी उपकरण', item: `${siteUrl}/tools` },
          { '@type': 'ListItem', position: 3, name: displayName, item: url },
        ],
      },
    ],
  };
}
