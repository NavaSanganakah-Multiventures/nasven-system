#!/usr/bin/env node
/**
 * panchang.mjs — पंचांग: तिथि, पक्ष, नक्षत्र, योग, करण, वार (भू-केंद्रीय)
 *
 * उपयोग:
 *   node panchang.mjs --date 2027-02-14 [--time 09:00] [--lat 26.9124 --lon 75.7873] [--tz 5.5]
 * आउटपुट: JSON (तिथि, पक्ष, नक्षत्र-पद, योग, करण, वार, सूर्य-चंद्र राशि)
 */
import { getPlanetaryPositions } from './vendor/astroLogic.js';

const argv = process.argv.slice(2);
const arg = n => { const i = argv.indexOf(`--${n}`); return i >= 0 ? argv[i + 1] : undefined; };
const date = arg('date'), time = arg('time') || '09:00';
const lat = parseFloat(arg('lat') || '0'), lon = parseFloat(arg('lon') || '0');
const tz = arg('tz') !== undefined ? parseFloat(arg('tz')) : 5.5;
if (!date) { console.error('आवश्यक: --date YYYY-MM-DD [--time HH:MM] [--lat --lon] [--tz 5.5]'); process.exit(2); }

const RASHI = ["मेष", "वृषभ", "मिथुन", "कर्क", "सिंह", "कन्या", "तुला", "वृश्चिक", "धनु", "मकर", "कुंभ", "मीन"];
const NAK = ["अश्विनी", "भरणी", "कृत्तिका", "रोहिणी", "मृगशिरा", "आर्द्रा", "पुनर्वसु", "पुष्य", "आश्लेषा", "मघा", "पूर्वाफाल्गुनी", "उत्तराफाल्गुनी", "हस्त", "चित्रा", "स्वाति", "विशाखा", "अनुराधा", "ज्येष्ठा", "मूल", "पूर्वाषाढ़ा", "उत्तराषाढ़ा", "श्रवण", "धनिष्ठा", "शतभिषा", "पूर्वाभाद्रपद", "उत्तराभाद्रपद", "रेवती"];
const TITHI = ["प्रतिपदा", "द्वितीया", "तृतीया", "चतुर्थी", "पंचमी", "षष्ठी", "सप्तमी", "अष्टमी", "नवमी", "दशमी", "एकादशी", "द्वादशी", "त्रयोदशी", "चतुर्दशी", "पूर्णिमा", "प्रतिपदा", "द्वितीया", "तृतीया", "चतुर्थी", "पंचमी", "षष्ठी", "सप्तमी", "अष्टमी", "नवमी", "दशमी", "एकादशी", "द्वादशी", "त्रयोदशी", "चतुर्दशी", "अमावस्या"];
const YOGA = ["विष्कुम्भ", "प्रीति", "आयुष्मान", "सौभाग्य", "शोभन", "अतिगण्ड", "सुकर्मा", "धृति", "शूल", "गण्ड", "वृद्धि", "ध्रुव", "व्याघात", "हर्षण", "वज्र", "सिद्धि", "व्यतीपात", "वरीयान", "परिघ", "शिव", "सिद्ध", "साध्य", "शुभ", "शुक्ल", "ब्रह्म", "ऐन्द्र", "वैधृति"];
const KARANA = ["बव", "बालव", "कौलव", "तैतिल", "गर", "वणिज", "विष्टि", "शकुनि", "चतुष्पाद", "नाग", "किस्तुघ्न"];
const VARA = ["रविवार", "सोमवार", "मंगलवार", "बुधवार", "गुरुवार", "शुक्रवार", "शनिवार"];
const norm = x => ((x % 360) + 360) % 360;

const [Y, M, D] = date.split('-').map(Number);
const [H, Mi] = time.split(':').map(Number);
const utc = new Date(Date.UTC(Y, M - 1, D, H, Mi) - tz * 3600000);
const p = getPlanetaryPositions(utc, lat, lon);

const sunL = norm(p.sun.nirayana), moonL = norm(p.moon.nirayana);
let diff = moonL - sunL; if (diff < 0) diff += 360;
const tithiIdx = Math.floor(diff / 12) + 1;
const karanaIdx = Math.floor(diff / 6);
const kIdx = karanaIdx === 0 ? 10 : (karanaIdx >= 57 ? karanaIdx - 50 : (karanaIdx - 1) % 7);
const yogaIdx = Math.floor(((sunL + moonL) % 360) / (360 / 27));
const nakIdx = Math.floor(moonL / (360 / 27));

console.log(JSON.stringify({
  input: { date, time, tz, utc: utc.toISOString() },
  tithi: TITHI[tithiIdx - 1],
  tithi_number: tithiIdx,
  paksha: tithiIdx <= 15 ? 'शुक्ल पक्ष' : 'कृष्ण पक्ष',
  nakshatra: NAK[nakIdx],
  nakshatra_pada: Math.floor((moonL - nakIdx * (360 / 27)) / (360 / 108)) + 1,
  yoga: YOGA[yogaIdx],
  karana: KARANA[kIdx] || null,
  vara: VARA[new Date(Date.UTC(Y, M - 1, D)).getUTCDay()],
  surya_rashi: RASHI[Math.floor(sunL / 30)],
  chandra_rashi: RASHI[Math.floor(moonL / 30)],
  note: 'तिथि/करण/योग भू-केंद्रीय सूर्य-चंद्र से; स्थानीय सूर्योदय-आधारित दिन-सीमा के लिए --time में सुबह का समय दें।'
}, null, 2));
