#!/usr/bin/env node
/**
 * kundli.mjs — पूर्ण कुंडली गणना (D1 + D9 + दशा + चर कारक + उपपद + गोचर)
 *
 * उपयोग:
 *   node kundli.mjs --date 1996-08-14 --time 14:30 --lat 26.9124 --lon 75.7873 [--tz 5.5] [--name "नाम"] [--gender female]
 *
 * date = स्थानीय (local) जन्म तिथि YYYY-MM-DD, time = स्थानीय समय HH:MM (24 घंटे)
 * tz = उस स्थान का UTC ऑफसेट घंटों में (भारत = 5.5, नेपाल = 5.75, दुबई = 4, लंदन = 0)
 * आउटपुट: JSON (stdout पर)
 * सभी ग्रह-अंश भू-केंद्रीय (geocentric), लाहिरी निरयण। लग्न स्थानीय (जन्म-स्थान से)।
 */
import { getPlanetaryPositions } from './vendor/astroLogic.js';
import { calculateVarga } from './vendor/vargaLogic.js';
import { calculateAstrologyData } from './vendor/ai_calc.js';

const RASHI = ["मेष", "वृषभ", "मिथुन", "कर्क", "सिंह", "कन्या", "तुला", "वृश्चिक", "धनु", "मकर", "कुंभ", "मीन"];
const RASHI_LORD = ["मंगल", "शुक्र", "बुध", "चंद्र", "सूर्य", "बुध", "शुक्र", "मंगल", "गुरु", "शनि", "शनि", "गुरु"];
const NAK = ["अश्विनी", "भरणी", "कृत्तिका", "रोहिणी", "मृगशिरा", "आर्द्रा", "पुनर्वसु", "पुष्य", "आश्लेषा",
  "मघा", "पूर्वाफाल्गुनी", "उत्तराफाल्गुनी", "हस्त", "चित्रा", "स्वाति", "विशाखा", "अनुराधा", "ज्येष्ठा",
  "मूल", "पूर्वाषाढ़ा", "उत्तराषाढ़ा", "श्रवण", "धनिष्ठा", "शतभिषा", "पूर्वाभाद्रपद", "उत्तराभाद्रपद", "रेवती"];
const NAK_LORD = ["केतु","शुक्र","सूर्य","चंद्र","मंगल","राहु","गुरु","शनि","बुध","केतु","शुक्र","सूर्य","चंद्र","मंगल","राहु","गुरु","शनि","बुध","केतु","शुक्र","सूर्य","चंद्र","मंगल","राहु","गुरु","शनि","बुध"];
const NAK_GANA = ["देव","मनुष्य","राक्षस","मनुष्य","देव","मनुष्य","देव","देव","राक्षस","राक्षस","मनुष्य","मनुष्य","देव","राक्षस","देव","राक्षस","देव","राक्षस","राक्षस","मनुष्य","मनुष्य","देव","राक्षस","राक्षस","मनुष्य","मनुष्य","देव"];
const BALADI = d => d < 6 ? 'बाल' : d < 12 ? 'कुमार' : d < 18 ? 'युवा' : d < 24 ? 'वृद्ध' : 'मृत';
const COMBUST_LIMIT = { "चंद्र": 12, "मंगल": 17, "बुध": 14, "गुरु": 11, "शुक्र": 10, "शनि": 15 };
const PLANETS = [
  ["sun", "सूर्य"], ["moon", "चंद्र"], ["mars", "मंगल"], ["mercury", "बुध"],
  ["jupiter", "गुरु"], ["venus", "शुक्र"], ["saturn", "शनि"], ["rahu", "राहु"], ["ketu", "केतु"]
];
const DASHA_LORDS = ["केतु", "शुक्र", "सूर्य", "चंद्र", "मंगल", "राहु", "गुरु", "शनि", "बुध"];
const DASHA_YEARS = [7, 20, 6, 10, 7, 18, 16, 19, 17];
const DAY = 86400000, YEAR_DAYS = 365.2425;

const EXALT = { "सूर्य": 1, "चंद्र": 2, "मंगल": 10, "बुध": 6, "गुरु": 4, "शुक्र": 12, "शनि": 7, "राहु": 2, "केतु": 8 };
const DEBIL = { "सूर्य": 7, "चंद्र": 8, "मंगल": 4, "बुध": 12, "गुरु": 10, "शुक्र": 6, "शनि": 1, "राहु": 8, "केतु": 2 };
const OWN = { "सूर्य": [5], "चंद्र": [4], "मंगल": [1, 8], "बुध": [3, 6], "गुरु": [9, 12], "शुक्र": [2, 7], "शनि": [10, 11], "राहु": [11], "केतु": [8] };

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) continue;
    const key = a.slice(2);
    const val = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : 'true';
    out[key] = val;
  }
  return out;
}
const sign = n => RASHI[n - 1];
const norm = x => ((x % 360) + 360) % 360;
const nakshatraOf = lon => {
  const i = Math.floor(norm(lon) / (360 / 27));
  const pada = Math.floor((norm(lon) - i * (360 / 27)) / (360 / 108)) + 1;
  return { name: NAK[i], index: i + 1, pada };
};
const dignity = (name, rashiNum, degInSign) => {
  if (EXALT[name] === rashiNum) return 'उच्च';
  if (DEBIL[name] === rashiNum) return 'नीच';
  if (OWN[name] && OWN[name].includes(rashiNum)) return 'स्वराशि';
  return '';
};
const fmtDate = ms => new Date(ms).toISOString().slice(0, 10);

function vimshottari(moonLon, birthMs) {
  const exact = norm(moonLon) / (360 / 27);
  const nakIdx = Math.floor(exact);
  const frac = exact - nakIdx;
  const startIdx = nakIdx % 9;
  const elapsed = DASHA_YEARS[startIdx] * frac;
  let cursor = birthMs - elapsed * YEAR_DAYS * DAY;
  const out = [];
  for (let i = 0; i < 9; i++) {
    const li = (startIdx + i) % 9;
    const spanDays = DASHA_YEARS[li] * YEAR_DAYS;
    const end = cursor + spanDays * DAY;
    const antar = [];
    let aCursor = cursor;
    for (let j = 0; j < 9; j++) {
      const aj = (li + j) % 9;
      const aSpan = spanDays * (DASHA_YEARS[aj] / 120);
      const aEnd = aCursor + aSpan * DAY;
      antar.push({ antardasha: DASHA_LORDS[aj], from: fmtDate(aCursor), to: fmtDate(aEnd) });
      aCursor = aEnd;
    }
    out.push({ mahadasha: DASHA_LORDS[li], from: fmtDate(cursor), to: fmtDate(end), antardashas: antar });
    cursor = end;
  }
  return out;
}

function arudhaPada(houseNum, lagnaRashi, planetRashi) {
  const houseSign = ((lagnaRashi - 1 + houseNum - 1) % 12) + 1;
  const lord = RASHI_LORD[houseSign - 1];
  const lordSign = planetRashi[lord];
  if (!lordSign) return null;
  const count = ((lordSign - houseSign + 12) % 12) + 1;
  let pada = ((lordSign - 1 + count - 1) % 12) + 1;
  const seventh = ((houseSign - 1 + 6) % 12) + 1;
  if (pada === houseSign || pada === seventh) pada = ((pada - 1 + 9) % 12) + 1;
  return pada;
}

// ---------- input ----------
const a = parseArgs(process.argv.slice(2));
if (!a.date || a.lat === undefined || a.lon === undefined) {
  console.error('आवश्यक: --date YYYY-MM-DD --lat <अक्षांश> --lon <देशांतर> [--time HH:MM] [--tz 5.5]');
  process.exit(2);
}
const tz = a.tz !== undefined ? parseFloat(a.tz) : 5.5;
const [Y, M, D] = a.date.split('-').map(Number);
const [H, Mi] = (a.time || '12:00').split(':').map(Number);
if (!Y || !M || !D || isNaN(H) || isNaN(Mi)) { console.error('तिथि/समय का प्रारूप गलत है'); process.exit(2); }
const lat = parseFloat(a.lat), lon = parseFloat(a.lon);
const birthMs = Date.UTC(Y, M - 1, D, H, Mi) - tz * 3600000;
const birthUTC = new Date(birthMs);

// ---------- D1 ----------
const raw = getPlanetaryPositions(birthUTC, lat, lon);
const lagnaLon = norm(raw.lagna.nirayana);
const lagnaRashi = Math.floor(lagnaLon / 30) + 1;
const houseOf = l => ((Math.floor(norm(l) / 30) + 1 - lagnaRashi + 12) % 12) + 1;

const planets = [];
const planetRashi = {};
for (const [key, name] of PLANETS) {
  const p = raw[key];
  if (!p || p.nirayana === undefined) continue;
  const l = norm(p.nirayana);
  const rashiNum = Math.floor(l / 30) + 1;
  planetRashi[name] = rashiNum;
  const d9 = calculateVarga(l, 9);
  planets.push({
    name,
    longitude: +l.toFixed(4),
    rashi: sign(rashiNum),
    rashi_num: rashiNum,
    degree_in_rashi: +(l % 30).toFixed(2),
    house: houseOf(l),
    nakshatra: nakshatraOf(l).name,
    pada: nakshatraOf(l).pada,
    dignity: dignity(name, rashiNum, l % 30),
    nakshatra_lord: NAK_LORD[nakshatraOf(l).index - 1],
    nakshatra_gana: NAK_GANA[nakshatraOf(l).index - 1],
    baladi_avastha: BALADI(l % 30),
    vargottama: d9.rashiNum === rashiNum,
    d9_rashi: d9.rashiName,
    d9_rashi_num: d9.rashiNum
  });
}

// ---------- वक्री/मार्गी (अगले दिन से तुलना) ----------
const nextDay = getPlanetaryPositions(new Date(birthUTC.getTime() + 86400000), lat, lon);
for (const p of planets) {
  if (['सूर्य', 'चंद्र', 'राहु', 'केतु'].includes(p.name)) { p.retrograde = null; continue; }
  const key = Object.keys({ sun: 1, moon: 1, mars: 1, mercury: 1, jupiter: 1, venus: 1, saturn: 1 });
  const map = { 'मंगल': 'mars', 'बुध': 'mercury', 'गुरु': 'jupiter', 'शुक्र': 'venus', 'शनि': 'saturn' };
  const k = map[p.name];
  p.retrograde = k && nextDay[k] ? norm(nextDay[k].nirayana) < norm(p.longitude) : null;
}

// ---------- अस्त (combustion) ----------
const sunLon = norm(planets.find(p => p.name === 'सूर्य').longitude);
for (const p of planets) {
  const lim = COMBUST_LIMIT[p.name];
  if (!lim) { p.combust = null; continue; }
  const d = Math.abs(((p.longitude - sunLon + 540) % 360) - 180);
  p.combust = d <= lim;
  p.distance_from_sun = +d.toFixed(2);
}

// ---------- houses ----------
const houses = {};
for (let h = 1; h <= 12; h++) houses[h] = [];
for (const p of planets) houses[p.house].push(p.name);
const bhavaLords = {};
for (let h = 1; h <= 12; h++) {
  const hs = ((lagnaRashi - 1 + h - 1) % 12) + 1;
  bhavaLords[h] = { rashi: sign(hs), lord: RASHI_LORD[hs - 1] };
}
const houseOfLord = lordName => {
  const p = planets.find(x => x.name === lordName);
  return p ? p.house : null;
};

// ---------- D9 chart ----------
const d9LagnaNum = calculateVarga(lagnaLon, 9).rashiNum;
const d9Houses = {};
for (let h = 1; h <= 12; h++) d9Houses[h] = [];
for (const p of planets) {
  const h = ((p.d9_rashi_num - d9LagnaNum + 12) % 12) + 1;
  p.d9_house = h;
  d9Houses[h].push(p.name);
}
const d9BhavaLords = {};
for (let h = 1; h <= 12; h++) {
  const hs = ((d9LagnaNum - 1 + h - 1) % 12) + 1;
  d9BhavaLords[h] = { rashi: sign(hs), lord: RASHI_LORD[hs - 1] };
}

// ---------- विवाह-संकेत (गणना-आधारित तथ्य, निष्कर्ष नहीं) ----------
const lordPlanetHouse = (h, map) => {
  const lord = map[h].lord;
  const p = planets.find(x => x.name === lord);
  return { lord, lord_house_d1: p ? p.house : null, lord_d9_rashi: p ? p.d9_rashi : null, lord_d9_house: p ? p.d9_house : null };
};
const marriage = {
  saptam_bhav: { house: 7, rashi: bhavaLords[7].rashi, lord: bhavaLords[7].lord, occupants_d1: houses[7], ...lordPlanetHouse(7, bhavaLords) },
  shukra: planets.find(p => p.name === 'शुक्र'),
  mangal: planets.find(p => p.name === 'मंगल'),
  guru: planets.find(p => p.name === 'गुरु'),
  d9_saptam_bhav: { house: 7, rashi: d9BhavaLords[7].rashi, lord: d9BhavaLords[7].lord, occupants_d9: d9Houses[7], ...lordPlanetHouse(7, d9BhavaLords) },
  pancham_bhav: { rashi: bhavaLords[5].rashi, lord: bhavaLords[5].lord, occupants_d1: houses[5], ...lordPlanetHouse(5, bhavaLords) },
  mangal_dosh: houses[1].includes('मंगल') || houses[4].includes('मंगल') || houses[7].includes('मंगल') || houses[8].includes('मंगल') || houses[12].includes('मंगल')
};

// ---------- चर कारक (जैमिनी) ----------
const charaList = planets
  .filter(p => ['सूर्य', 'चंद्र', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि'].includes(p.name))
  .map(p => ({ name: p.name, deg: p.degree_in_rashi, rashi: p.rashi }))
  .sort((x, y) => y.deg - x.deg);
const karakaNames = ['AK (आत्मकारक)', 'AmK (अमात्यकारक)', 'BK (भ्रातृकारक)', 'MK (मातृकारक)', 'PK (पुत्रकारक)', 'GK (ज्ञातिकारक)', 'DK (दाराकारक)'];
const charaKarakas = {};
charaList.forEach((c, i) => { if (karakaNames[i]) charaKarakas[karakaNames[i]] = `${c.name} (${c.rashi} ${c.deg.toFixed(2)}°)`; });

// ---------- भाव-चलित (श्रीपति) — मुख्य भाव से अलग, संधि-स्थ ग्रहों के लिए निर्णायक ----------
let bhavachalit = null;
try {
  const b = bundle;   // ai_bundle: chalit_bhav प्रत्येक ग्रह के लिए
  if (b && b.planets) {
    bhavachalit = {
      planets: b.planets.map(str => {
        const name = (str.match(/name: ([^,]+)/) || [])[1];
        const chalit = parseInt((str.match(/chalit_bhav: (\d+)/) || [])[1], 10);
        const rashi = (str.match(/rashi: ([^,]+)/) || [])[1];
        const bhav = parseInt((str.match(/bhav: (\d+)/) || [])[1], 10);
        return { name, rashi, rashi_bhav: bhav, chalit_bhav: chalit, bhava_chalit_antar: chalit !== bhav ? 'बदला' : 'समान' };
      }),
      note: 'राशि-भाव (whole sign) से चलित-भाव अलग हो तो चलित को प्राथमिकता दें — विशेषतः संधि (भाव-अंत) पर बैठे ग्रह के लिए।'
    };
  }
} catch (e) { bhavachalit = { error: String(e) }; }

// ---------- त्रिक-भाव (६/८/१२) — स्वामी और उनके नक्षत्र (दोष-विचार का मुख्य आधार) ----------
const trishadaya = [6, 8, 12].map(h => {
  const lord = bhavaLords[h].lord;
  const lordPlanet = planets.find(x => x.name === lord);
  const occupants = houses[h];
  return {
    bhava: h,
    rashi: bhavaLords[h].rashi,
    swami: lord,
    swami_ka_bhav: lordPlanet ? lordPlanet.house : null,
    swami_ka_nakshatra: lordPlanet ? lordPlanet.nakshatra : null,
    swami_ka_nakshatra_swami: lordPlanet ? lordPlanet.nakshatra_lord : null,
    swami_ka_bal: lordPlanet ? (lordPlanet.dignity || 'सम') : null,
    bhava_me_sthit_grah: occupants,
    bhava_me_sthit_grah_ke_nakshatra: occupants.map(n => {
      const p = planets.find(x => x.name === n);
      return p ? { grah: n, nakshatra: p.nakshatra, nakshatra_swami: p.nakshatra_lord } : null;
    }).filter(Boolean)
  };
});

// ---------- आरूढ़ पद (जैमिनी): AL, धन-पद A2, A7, UL (A12) ----------
const arudhaPadas = {};
for (let h = 1; h <= 12; h++) {
  const num = arudhaPada(h, lagnaRashi, planetRashi);
  if (!num) continue;
  arudhaPadas['A' + h] = {
    bhav: h,
    rashi: sign(num),
    rashi_num: num,
    house_from_lagna: ((num - lagnaRashi + 12) % 12) + 1
  };
}
const ulNum = arudhaPada(12, lagnaRashi, planetRashi);
const alNum = arudhaPada(1, lagnaRashi, planetRashi);
const a7Num = arudhaPada(7, lagnaRashi, planetRashi);

// जैमिनी धन-नियम (ज्योतिष रत्नाकर, जैमिनि मत): लग्नारूढ़ से सप्तमारूढ़ केन्द्र/त्रिकोण में = लक्ष्मीवान; ६/८/१२ में = दरिद्र
let jaiminiWealth = null;
if (alNum && a7Num) {
  const rel = ((a7Num - alNum + 12) % 12) + 1;
  jaiminiWealth = {
    arudha_lagna: { rashi: sign(alNum), lord: RASHI_LORD[alNum - 1] },
    saptam_arudha: { rashi: sign(a7Num) },
    saptam_arudha_from_al: rel,
    verdict: [1, 4, 5, 7, 9, 10].includes(rel) ? 'धन-वृद्धि का संकेत (लक्ष्मीवान)' : [6, 8, 12].includes(rel) ? 'धन-क्षय का संकेत (दरिद्रता की ओर)' : 'मध्यम (धन-विचार इन भावों से नहीं)',
    source: 'ज्योतिष रत्नाकर (जैमिनि मत) — लग्नारूढ़ से सप्तमारूढ़ की स्थिति'
  };
}

// ---------- इन्दु लग्न (धन लग्न) — परंपरागत धन-मान विधि ----------
const DHANA_VALUE = { 'सूर्य': 30, 'चंद्र': 16, 'मंगल': 6, 'बुध': 8, 'गुरु': 10, 'शुक्र': 12, 'शनि': 1 };
const ninthFromLagna = RASHI_LORD[((lagnaRashi - 1 + 8) % 12)];
const moonRashiIndu = Math.floor(norm(raw.moon.nirayana) / 30) + 1;
const ninthFromMoon = RASHI_LORD[((moonRashiIndu - 1 + 8) % 12)];
const induSum = (DHANA_VALUE[ninthFromLagna] || 0) + (DHANA_VALUE[ninthFromMoon] || 0);
const induRem = induSum % 12 === 0 ? 12 : induSum % 12;
const induNum = ((moonRashiIndu - 1 + induRem - 1) % 12) + 1;
const induLagna = {
  ninth_lord_from_lagna: ninthFromLagna,
  ninth_lord_from_moon: ninthFromMoon,
  dhana_values: { [ninthFromLagna]: DHANA_VALUE[ninthFromLagna], [ninthFromMoon]: DHANA_VALUE[ninthFromMoon] },
  sum: induSum,
  remainder: induRem,
  rashi: sign(induNum),
  rashi_num: induNum,
  house_from_lagna: ((induNum - lagnaRashi + 12) % 12) + 1,
  method_note: 'परंपरागत धन-मान विधि (सूर्य ३०, चंद्र १६, मंगल ६, बुध ८, गुरु १०, शुक्र १२, शनि १): लग्न से नवमेश व चंद्र से नवमेश के धन-मान का योग, १२ से भाग, शेष चंद्र-राशि से गिना गया। इस ज्ञान-कोष में इसका मूल श्लोक नहीं मिला — पुष्टि के लिए चिह्नित है।'
};

// ---------- दशा ----------
const moonLon = raw.moon.nirayana;
const dashaTable = vimshottari(moonLon, birthMs);
const nowMs = Date.now();
const chain = [];
let scope = dashaTable;
for (let lvl = 0; lvl < 3; lvl++) {
  const hit = scope.find(d => nowMs >= Date.parse(d.from) && nowMs < Date.parse(d.to));
  if (!hit) break;
  chain.push(lvl === 0 ? `${hit.mahadasha} महादशा (${hit.from} → ${hit.to})` : `${hit.antardasha} अंतर्दशा (${hit.from} → ${hit.to})`);
  scope = hit.antardashas || [];
}

// ---------- गोचर (आज) ----------
const transit = getPlanetaryPositions(new Date(), lat, lon);
const moonRashi = Math.floor(norm(moonLon) / 30) + 1;
const gochar = PLANETS.filter(([k]) => transit[k] && transit[k].nirayana !== undefined).map(([k, name]) => {
  const l = norm(transit[k].nirayana);
  const r = Math.floor(l / 30) + 1;
  return {
    name,
    rashi: sign(r),
    house_from_lagna: ((r - lagnaRashi + 12) % 12) + 1,
    house_from_moon: ((r - moonRashi + 12) % 12) + 1,
    nakshatra: nakshatraOf(l).name
  };
});

// ---------- AI bundle (मूल प्रोजेक्ट का सारांश) ----------
let bundle = null;
try {
  bundle = calculateAstrologyData(Y, M, D, H, Mi, lat, lon, tz);
} catch (e) { bundle = { error: String(e) }; }

const result = {
  input: { date: a.date, time: a.time || '12:00', tz, lat, lon, place: a.place || null, gender: a.gender || null, utc: birthUTC.toISOString() },
  lagna: {
    rashi: sign(lagnaRashi), rashi_num: lagnaRashi, degree_in_rashi: +(lagnaLon % 30).toFixed(2),
    nakshatra: nakshatraOf(lagnaLon).name, pada: nakshatraOf(lagnaLon).pada, lord: RASHI_LORD[lagnaRashi - 1]
  },
  chandra: { rashi: sign(moonRashi), nakshatra: nakshatraOf(moonLon).name, pada: nakshatraOf(moonLon).pada },
  planets,
  houses_d1: houses,
  bhava_lords_d1: bhavaLords,
  d9: { lagna_rashi: sign(d9LagnaNum), lagna_rashi_num: d9LagnaNum, houses: d9Houses, bhava_lords: d9BhavaLords },
  marriage_facts: marriage,
  chara_karakas: charaKarakas,
  bhavachalit: bhavachalit,
  trishadaya: trishadaya,
  arudha_padas: arudhaPadas,
  jaimini_wealth: jaiminiWealth,
  indu_lagna: induLagna,
  upapada_lagna: ulNum ? { rashi: sign(ulNum), rashi_num: ulNum, house_from_lagna: ((ulNum - lagnaRashi + 12) % 12) + 1, second_from_ul: sign(((ulNum - 1 + 1) % 12) + 1) } : null,
  dasha: { current_chain: chain, table: dashaTable },
  gochar_today: gochar,
  ashtakvarga_sav: bundle && bundle.ashtakvarga ? bundle.ashtakvarga : null,
  ashtakvarga_bav: bundle && bundle.ashtakvarga_bav ? bundle.ashtakvarga_bav : null,
  ai_bundle: bundle
};

console.log(JSON.stringify(result, null, 2));
