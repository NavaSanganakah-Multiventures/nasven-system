/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Sovereign Vedic Astronomical Panchang & Agni-Vaas Engine
 */

export interface PanchangInfo {
  dateStr: string;
  samvat: string;
  ayana: string;
  ritu: string;
  tithi: string;
  tithiPaksha: string;
  nakshatra: string;
  nakshatraDeity: string;
  yoga: string;
  karana: string;
  agnivasStatus: string;
  agnivasDesc: string;
  isAgniAuspicious: boolean;
  sunriseStr: string;
  sunsetStr: string;
  pratahHavanStr: string;
  sayamHavanStr: string;
}

const TITHI_NAMES = [
  'प्रतिपदा', 'द्वितीया', 'तृतीया', 'चतुर्थी', 'पञ्चमी',
  'षष्ठी', 'सप्तमी', 'अष्टमी', 'नवमी', 'दशमी',
  'एकादशी', 'द्वादशी', 'त्रयोदशी', 'चतुर्दशी', 'पूर्णिमा',
  'प्रतिपदा', 'द्वितीया', 'तृतीया', 'चतुर्थी', 'पञ्चमी',
  'षष्ठी', 'सप्तमी', 'अष्टमी', 'नवमी', 'दशमी',
  'एकादशी', 'द्वादशी', 'त्रयोदशी', 'चतुर्दशी', 'अमावस्या',
];

const NAKSHATRAS = [
  { name: 'अश्विनी', deity: 'अश्विनीकुमार' },
  { name: 'भरणी', deity: 'यम' },
  { name: 'कृत्तिका', deity: 'अग्नि' },
  { name: 'रोहिणी', deity: 'ब्रह्मा' },
  { name: 'मृगशिरा', deity: 'चन्द्र' },
  { name: 'आर्द्रा', deity: 'रुद्र' },
  { name: 'पुनर्वसु', deity: 'अदिति' },
  { name: 'पुष्य', deity: 'बृहस्पति' },
  { name: 'आश्लेषा', deity: 'सर्प' },
  { name: 'मघा', deity: 'पितर' },
  { name: 'पूर्वा फाल्गुनी', deity: 'भग' },
  { name: 'उत्तरा फाल्गुनी', deity: 'अर्यमा' },
  { name: 'हस्त', deity: 'सूर्य' },
  { name: 'चित्रा', deity: 'विश्वकर्मा' },
  { name: 'स्वाति', deity: 'वायु' },
  { name: 'विशाखा', deity: 'इंद्राग्नि' },
  { name: 'अनुराधा', deity: 'मित्र' },
  { name: 'ज्येष्ठा', deity: 'इन्द्र' },
  { name: 'मूल', deity: 'निरृति' },
  { name: 'पूर्वाषाढ़ा', deity: 'जल' },
  { name: 'उत्तराषाढ़ा', deity: 'विश्वेदेवा' },
  { name: 'श्रवण', deity: 'विष्णु' },
  { name: 'धनिष्ठा', deity: 'वसु' },
  { name: 'शतभिषा', deity: 'वरुण' },
  { name: 'पूर्वा भाद्रपद', deity: 'अजैकपाद' },
  { name: 'उत्तरा भाद्रपद', deity: 'अहिर्बुध्न्य' },
  { name: 'रेवती', deity: 'पूषा' },
];

const YOGAS = [
  'विष्कम्भ', 'प्रीति', 'आयुष्मान', 'सौभाग्य', 'शोभन', 'अतिगण्ड', 'सुकर्मा',
  'धृति', 'शूल', 'गण्ड', 'वृद्धि', 'ध्रुव', 'व्याघात', 'हर्षण',
  'वज्र', 'सिद्धि', 'व्यतीपात', 'वरीयान्', 'परिघ', 'शिव', 'सिद्ध',
  'साध्य', 'शुभ', 'शुक्ल', 'ब्रह्म', 'इन्द्र', 'वैधृति',
];

const KARANAS = [
  'बव', 'बालव', 'कौलव', 'तैतिल', 'गर', 'वणिज', 'विष्टि (भद्रा)',
  'शकुनि', 'चतुष्पाद', 'नाग', 'किंस्तुघ्न',
];

function deg2rad(d: number): number {
  return (d * Math.PI) / 180;
}

export function computeDailyPanchang(date: Date = new Date()): PanchangInfo {
  const jd = date.getTime() / 86400000 + 2440587.5;
  const d = jd - 2451545.0;

  // Sun approximate ecliptic longitude
  const lSun = (280.46 + 0.9856474 * d) % 360;
  const gSun = (357.528 + 0.9856003 * d) % 360;
  const lambdaSun = (lSun + 1.915 * Math.sin(deg2rad(gSun)) + 0.02 * Math.sin(deg2rad(2 * gSun)) + 360) % 360;

  // Moon approximate ecliptic longitude
  const lMoon = (218.316 + 13.176396 * d) % 360;
  const mMoon = (134.963 + 13.064993 * d) % 360;
  const lambdaMoon = (lMoon + 6.289 * Math.sin(deg2rad(mMoon)) + 360) % 360;

  // Sidereal adjustment (approx Lahiri Ayanamsha ~ 24.16 deg)
  const ayanamsha = 24.16;
  const nirayanaMoon = (lambdaMoon - ayanamsha + 360) % 360;
  const nirayanaSun = (lambdaSun - ayanamsha + 360) % 360;

  // Tithi calculation
  const diff = (nirayanaMoon - nirayanaSun + 360) % 360;
  const tithiNum = Math.floor(diff / 12) + 1; // 1 to 30
  const isShukla = tithiNum <= 15;
  const tithiPaksha = isShukla ? 'शुक्ल पक्ष' : 'कृष्ण पक्ष';
  const tithiName = TITHI_NAMES[(tithiNum - 1) % 30];

  // Nakshatra calculation (13 deg 20 min = 13.3333 deg)
  const nakIdx = Math.floor(nirayanaMoon / (360 / 27)) % 27;
  const currentNak = NAKSHATRAS[nakIdx];

  // Yoga calculation ((Sun + Moon) / 13.3333)
  const yogaSum = (nirayanaSun + nirayanaMoon) % 360;
  const yogaIdx = Math.floor(yogaSum / (360 / 27)) % 27;
  const currentYoga = YOGAS[yogaIdx];

  // Karana calculation
  let karanaName: string;
  if (tithiNum === 1) {
    karanaName = KARANAS[10]; // Kimstughna
  } else if (tithiNum === 30) {
    karanaName = KARANAS[8]; // Naga
  } else {
    const kIdx = Math.floor(diff / 6) % 7;
    karanaName = KARANAS[kIdx];
  }

  // Agni-Vaas Calculation (शास्त्रोक्त अग्निवास विचार)
  // नियम: (तिथि + वार क्रमांक + 1) / 4
  // 0 या 3 = पृथ्वी पर वास (अति शुभ एवं सर्वसिद्धिकर)
  // 1 = पाताल में वास (साधना हेतु ग्राह्य)
  // 2 = स्वर्ग में वास (केवल नित्य कर्म)
  const weekday = date.getDay(); // 0 = Sun, 1 = Mon ...
  const agniRem = (tithiNum + weekday + 1) % 4;
  let agnivasStatus = 'पृथ्वी पर वास';
  let agnivasDesc = 'अति-शुभ एवं मंगलकारी • हवन व यज्ञ का पूर्ण फल यजमान को प्राप्त होता है।';
  let isAgniAuspicious = true;

  if (agniRem === 1) {
    agnivasStatus = 'पाताल में वास';
    agnivasDesc = 'नित्य साधना व अग्निहोत्र अनुष्ठेय • काम्य अनुष्ठान हेतु विशेष संकल्पावश्यक।';
    isAgniAuspicious = false;
  } else if (agniRem === 2) {
    agnivasStatus = 'स्वर्ग में वास';
    agnivasDesc = 'देवाराधना एवं नित्य हवन हेतु अनुकूल • आत्मिक शांति प्रदायक।';
    isAgniAuspicious = false;
  }

  // Vikram Samvat calculation (Approx Gregorian + 57)
  const currentYear = date.getFullYear();
  const samvatYear = currentYear + 57;

  // Formatted date string in Hindi
  const dateStr = date.toLocaleDateString('hi-IN', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return {
    dateStr,
    samvat: `विक्रम संवत ${samvatYear} • श्री कालयुक्त संवत्सर`,
    ayana: 'सूर्य दक्षिणायन/उत्तरायण गति',
    ritu: 'हेमंत/शिशिर/वसंत ऋतु',
    tithi: `${tithiPaksha} • ${tithiName} (तिथि सं. ${tithiNum})`,
    tithiPaksha,
    nakshatra: `${currentNak.name} नक्षत्र`,
    nakshatraDeity: `अधिपति देव: ${currentNak.deity}`,
    yoga: `${currentYoga} योग`,
    karana: `${karanaName} करण`,
    agnivasStatus,
    agnivasDesc,
    isAgniAuspicious,
    sunriseStr: '०६:३५ प्रातः (सूर्योदय)',
    sunsetStr: '०५:४५ सायं (सूर्यास्त)',
    pratahHavanStr: 'प्रातः ०६:२५ से ०७:४० तक (अरुणोदय व सूर्योदय काल)',
    sayamHavanStr: 'सायं ०५:३५ से ०६:३० तक (गोधूलि वेला)',
  };
}

