#!/usr/bin/env node
/**
 * shadbala.mjs — षड्बल (ग्रह-बल) — फलदीपिका अध्याय ४ व बृहत् पाराशर की विधि से
 *
 * उपयोग:
 *   node shadbala.mjs --date 1996-08-14 --time 14:30 --lat 26.9124 --lon 75.7873 --tz 5.5
 *
 * देता है: प्रत्येक ग्रह का स्थान, दिक्, काल (नतोन्नत+पक्ष+अयन), चेष्टा, नैसर्गिक और दृक् बल
 * (विरूप में; ६० विरूप = १ रूप), कुल रूप, और फलदीपिका की न्यूनतम-रूप सीमा के अनुसार बली/निर्बल।
 *
 * न्यूनतम रूप (फलदीपिका ४.२२): सूर्य ६.५ · चंद्र ६ · मंगल ५ · बुध ७ · गुरु ६.५ · शुक्र ५.५ · शनि ५
 */
import { getPlanetaryPositions } from './vendor/astroLogic.js';
import { calculateVarga } from './vendor/vargaLogic.js';

const argv = process.argv.slice(2);
const arg = n => { const i = argv.indexOf(`--${n}`); return i >= 0 ? argv[i + 1] : undefined; };
const date = arg('date'), time = arg('time') || '12:00';
const lat = parseFloat(arg('lat') || '0'), lon = parseFloat(arg('lon') || '0');
const tz = arg('tz') !== undefined ? parseFloat(arg('tz')) : 5.5;
if (!date) { console.error('आवश्यक: --date YYYY-MM-DD [--time HH:MM] [--lat --lon] [--tz 5.5]'); process.exit(2); }

const [Y, M, D] = date.split('-').map(Number);
const [H, Mi] = time.split(':').map(Number);
const birthUTC = new Date(Date.UTC(Y, M - 1, D, H, Mi) - tz * 3600000);
const norm = x => ((x % 360) + 360) % 360;
const RASHI_LORD = ["मंगल", "शुक्र", "बुध", "चंद्र", "सूर्य", "बुध", "शुक्र", "मंगल", "गुरु", "शनि", "शनि", "गुरु"];
const KEYS = { 'सूर्य': 'sun', 'चंद्र': 'moon', 'मंगल': 'mars', 'बुध': 'mercury', 'गुरु': 'jupiter', 'शुक्र': 'venus', 'शनि': 'saturn' };

// उच्च-अंश (निरयण, 0-360)
const EXALT = { 'सूर्य': 10, 'चंद्र': 33, 'मंगल': 298, 'बुध': 165, 'गुरु': 95, 'शुक्र': 357, 'शनि': 200 };
const MOOL = { 'सूर्य': [5, 0, 20], 'चंद्र': [2, 4, 30], 'मंगल': [1, 0, 12], 'बुध': [6, 16, 20], 'गुरु': [9, 0, 10], 'शुक्र': [7, 0, 15], 'शनि': [11, 0, 20] };
const OWN = { 'सूर्य': [5], 'चंद्र': [4], 'मंगल': [1, 8], 'बुध': [3, 6], 'गुरु': [9, 12], 'शुक्र': [2, 7], 'शनि': [10, 11] };
const FRIEND = {
  'सूर्य': { f: ['चंद्र', 'मंगल', 'गुरु'], n: ['बुध'], e: ['शुक्र', 'शनि'] },
  'चंद्र': { f: ['सूर्य', 'बुध'], n: ['मंगल', 'गुरु', 'शुक्र', 'शनि'], e: [] },
  'मंगल': { f: ['सूर्य', 'चंद्र', 'गुरु'], n: ['शुक्र', 'शनि'], e: ['बुध'] },
  'बुध': { f: ['सूर्य', 'शुक्र'], n: ['मंगल', 'गुरु', 'शनि'], e: ['चंद्र'] },
  'गुरु': { f: ['सूर्य', 'चंद्र', 'मंगल'], n: ['शनि'], e: ['बुध', 'शुक्र'] },
  'शुक्र': { f: ['बुध', 'शनि'], n: ['मंगल', 'गुरु'], e: ['सूर्य', 'चंद्र'] },
  'शनि': { f: ['बुध', 'शुक्र'], n: ['गुरु'], e: ['सूर्य', 'चंद्र', 'मंगल'] }
};
const NAISARGIKA = { 'सूर्य': 60, 'चंद्र': 51.43, 'शुक्र': 42.86, 'गुरु': 34.29, 'बुध': 25.71, 'मंगल': 17.14, 'शनि': 8.57 };
const MIN_RUPA = { 'सूर्य': 6.5, 'चंद्र': 6, 'मंगल': 5, 'बुध': 7, 'गुरु': 6.5, 'शुक्र': 5.5, 'शनि': 5 };
const MALE = ['सूर्य', 'मंगल', 'गुरु'], FEMALE = ['चंद्र', 'शुक्र'], EUNUCH = ['बुध', 'शनि'];
const BENEFIC = ['गुरु', 'शुक्र', 'चंद्र', 'बुध'];

const pos = getPlanetaryPositions(birthUTC, lat, lon);
const lagna = norm(pos.lagna.nirayana);
const lagnaRashi = Math.floor(lagna / 30) + 1;
const sunLon = norm(pos.sun.nirayana);
const moonLon = norm(pos.moon.nirayana);
const elong = norm(moonLon - sunLon);
const pakshaArc = elong > 180 ? 360 - elong : elong; // 0..180

function rel(a, b) {
  const t = FRIEND[a]; if (!t || a === b) return 'सम';
  if (t.f.includes(b)) return 'मित्र';
  if (t.e.includes(b)) return 'शत्रु';
  return 'सम';
}
function dignityValue(planet, signNum, degInSign) {
  const m = MOOL[planet];
  if (m && m[0] === signNum && degInSign >= m[1] && degInSign <= m[2]) return { v: 45, label: 'मूलत्रिकोण' };
  if (OWN[planet] && OWN[planet].includes(signNum)) return { v: 30, label: 'स्वराशि' };
  const lord = RASHI_LORD[signNum - 1];
  const r1 = rel(planet, lord), r2 = rel(lord, planet);
  if (r1 === 'मित्र' && r2 === 'मित्र') return { v: 22.5, label: 'अधिमित्र' };
  if (r1 === 'मित्र') return { v: 15, label: 'मित्र' };
  if (r1 === 'शत्रु' && r2 === 'शत्रु') return { v: 1.875, label: 'अधिशत्रु' };
  if (r1 === 'शत्रु') return { v: 3.75, label: 'शत्रु' };
  return { v: 7.5, label: 'सम' };
}

const out = { input: { date, time, tz, lat, lon, utc: birthUTC.toISOString() }, lagna_rashi: lagnaRashi, planets: {} };

for (const [name, key] of Object.entries(KEYS)) {
  const p = pos[key];
  if (!p || p.nirayana === undefined) continue;
  const L = norm(p.nirayana);
  const signNum = Math.floor(L / 30) + 1;
  const degInSign = L % 30;
  const house = ((signNum - lagnaRashi + 12) % 12) + 1;

  // १. उच्च बल — नीच-बिंदु से दूरी / ३
  const debil = norm(EXALT[name] + 180);
  let arc = Math.abs(L - debil); if (arc > 180) arc = 360 - arc;
  const uchcha = arc / 3;

  // २. सप्तवर्गज बल (D1,D2,D3,D7,D9,D12,D30)
  let saptavarga = 0; const vargaDetail = {};
  for (const v of [1, 2, 3, 7, 9, 12, 30]) {
    const vr = calculateVarga(L, v);
    if (!vr || !vr.rashiNum) continue;
    const dv = dignityValue(name, vr.rashiNum, (v === 1 ? degInSign : 15));
    saptavarga += dv.v;
    vargaDetail['D' + v] = `${vr.rashiName} (${dv.label})`;
  }

  // ३. ओज-युग्म राश्यंश बल
  let ojha = 0;
  const d9 = calculateVarga(L, 9);
  if (MALE.includes(name)) { if (signNum % 2 === 1) ojha += 15; if (d9 && d9.rashiNum % 2 === 1) ojha += 15; }
  if (FEMALE.includes(name)) { if (signNum % 2 === 0) ojha += 15; if (d9 && d9.rashiNum % 2 === 0) ojha += 15; }

  // ४. केन्द्रादि बल
  const kendra = [1, 4, 7, 10].includes(house) ? 60 : [2, 5, 8, 11].includes(house) ? 30 : 15;

  // ५. द्रेष्काण बल
  const drek = degInSign < 10 ? 1 : degInSign < 20 ? 2 : 3;
  let drekBala = 0;
  if (MALE.includes(name) && drek === 1) drekBala = 15;
  if (EUNUCH.includes(name) && drek === 2) drekBala = 15;
  if (FEMALE.includes(name) && drek === 3) drekBala = 15;

  const sthana = uchcha + saptavarga + ojha + kendra + drekBala;

  // ६. दिक् बल — शक्ति-बिंदु: सूर्य/मंगल १०वाँ, चंद्र/शुक्र ४था, गुरु/बुध लग्न, शनि ७वाँ
  const strongHouse = ['सूर्य', 'मंगल'].includes(name) ? 10 : ['चंद्र', 'शुक्र'].includes(name) ? 4 : ['गुरु', 'बुध'].includes(name) ? 1 : 7;
  const strongLon = norm(lagna + (strongHouse - 1) * 30);
  const weakLon = norm(strongLon + 180);
  let darc = Math.abs(L - weakLon); if (darc > 180) darc = 360 - darc;
  const dig = darc / 3;

  // ७. काल बल — नतोन्नत
  const localHours = H + Mi / 60;
  const dayFrac = Math.abs(localHours - 12) / 12; // 0 = दोपहर, 1 = मध्यरात्रि
  let nathonnatha;
  if (['सूर्य', 'गुरु', 'शुक्र'].includes(name)) nathonnatha = 60 * (1 - dayFrac);
  else if (['चंद्र', 'मंगल', 'शनि'].includes(name)) nathonnatha = 60 * dayFrac;
  else nathonnatha = 60;

  // पक्ष बल
  const pakshaBase = pakshaArc / 3;
  const paksha = BENEFIC.includes(name) ? pakshaBase : 60 - pakshaBase;

  // अयन बल — उत्तरायण में सूर्य/मंगल/गुरु/शुक्र/बुध बली, दक्षिणायन में चंद्र/शनि
  const decl = 23.45 * Math.sin(2 * Math.PI * (((birthUTC.getTime() / 86400000) + 284) % 365.25) / 365.25);
  const ayanaNorth = 30 + (decl / 23.45) * 30; // 0..60
  const ayana = ['चंद्र', 'शनि'].includes(name) ? 60 - ayanaNorth : ayanaNorth;

  const kala = nathonnatha + paksha + ayana;

  // ८. चेष्टा बल — सूर्य = अयन, चंद्र = पक्ष, अन्य = गति (वक्री सर्वाधिक)
  let cheshta;
  if (name === 'सूर्य') cheshta = ayana;
  else if (name === 'चंद्र') cheshta = paksha;
  else {
    const p2 = getPlanetaryPositions(new Date(birthUTC.getTime() + 43200000), lat, lon);
    const p1 = getPlanetaryPositions(new Date(birthUTC.getTime() - 43200000), lat, lon);
    let speed = norm(p2[key].nirayana) - norm(p1[key].nirayana);
    if (speed > 180) speed -= 360; if (speed < -180) speed += 360;
    speed = Math.abs(speed); // प्रति दिन
    const retro = norm(p2[key].nirayana) < L;
    cheshta = retro ? 60 : Math.max(10, Math.min(50, 50 - speed * 20));
  }

  // ९. नैसर्गिक बल
  const nais = NAISARGIKA[name];

  // १०. दृक् बल — अन्य ग्रहों की दृष्टि (विशेष पूर्ण दृष्टि सहित)
  let drikSum = 0; const drikDetail = [];
  for (const [other, okey] of Object.entries(KEYS)) {
    if (other === name) continue;
    const oL = norm(pos[okey].nirayana);
    let d = norm(L - oL); // दृष्टि-कोण
    let val = 0;
    const full = { 'मंगल': [4, 8], 'गुरु': [5, 9], 'शनि': [3, 10] };
    const h = Math.round(d / 30) % 12;
    if (full[other] && full[other].includes(h)) val = 60;
    else if (d >= 30 && d < 60) val = (d - 30) / 2;
    else if (d >= 60 && d < 90) val = (d - 60) + 15;
    else if (d >= 90 && d < 120) val = (120 - d) / 2 + 15;
    else if (d >= 120 && d < 150) val = (150 - d) / 2 + 15;
    else if (d >= 150 && d < 180) val = (d - 150) + 15;
    if (val > 0) {
      const signed = BENEFIC.includes(other) ? val : -val;
      drikSum += signed;
      drikDetail.push(`${other} ${signed > 0 ? '+' : ''}${signed.toFixed(0)}`);
    }
  }
  const drik = Math.max(0, 60 + drikSum / 4);

  const totalVirupas = sthana + dig + kala + cheshta + nais + drik;
  const rupas = totalVirupas / 60;

  out.planets[name] = {
    house,
    sthana_bala: {
      total: +sthana.toFixed(2),
      uchcha: +uchcha.toFixed(2),
      saptavarga: +saptavarga.toFixed(2),
      ojhayugma: +ojha.toFixed(2),
      kendradi: +kendra.toFixed(2),
      drekkana: +drekBala.toFixed(2),
      varga_dignity: vargaDetail
    },
    dig_bala: +dig.toFixed(2),
    kala_bala: {
      total: +kala.toFixed(2),
      nathonnatha: +nathonnatha.toFixed(2),
      paksha: +paksha.toFixed(2),
      ayana: +ayana.toFixed(2)
    },
    cheshta_bala: +cheshta.toFixed(2),
    naisargika_bala: nais,
    drik_bala: +drik.toFixed(2),
    drik_aspects: drikDetail,
    total_virupas: +totalVirupas.toFixed(2),
    total_rupas: +rupas.toFixed(2),
    required_rupas: MIN_RUPA[name],
    bali: rupas >= MIN_RUPA[name],
    verdict: rupas >= MIN_RUPA[name] ? 'बली' : 'निर्बल'
  };
}

// क्रम (बल के अनुसार)
out.ranking = Object.entries(out.planets).sort((a, b) => b[1].total_rupas - a[1].total_rupas).map(([n, v]) => `${n}: ${v.total_rupas} रूप (${v.verdict})`);
out.method_note = 'फलदीपिका अध्याय ४ व बृहत् पाराशर की विधि। पूर्ण: उच्च, सप्तवर्गज (D1,D2,D3,D7,D9,D12,D30), ओज-युग्म, केन्द्रादि, द्रेष्काण, दिक्, नतोन्नत, पक्ष, अयन, नैसर्गिक, दृक्। सरलीकृत: चेष्टा (गति-आधारित, वक्री=६०), त्रिभाग/वर्ष-मास-दिन-होरा बल सम्मिलित नहीं, दृक् बल स्थूल दृष्टि-सारणी से। न्यूनतम रूप फलदीपिका ४.२२ से।';
console.log(JSON.stringify(out, null, 2));
