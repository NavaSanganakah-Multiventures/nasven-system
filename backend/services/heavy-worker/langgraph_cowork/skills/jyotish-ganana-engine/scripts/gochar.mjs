#!/usr/bin/env node
/**
 * gochar.mjs — किसी भी तिथि/समय का गोचर (भू-केंद्रीय), जन्म-कुंडली के संदर्भ में
 *
 * दो तरह से चलता है:
 *  1) जन्म-कुंडली के साथ (सामान्य उपयोग — भाव, दशा और गोचर एक साथ):
 *     node gochar.mjs --natal "1996-08-14 14:30 26.9124 75.7873 5.5" --at 2029-08-15 [--time 09:00]
 *  2) केवल गोचर (जन्म-कुंडली के बिना — राशि/नक्षत्र/वक्री):
 *     node gochar.mjs --at 2029-08-15 [--time 09:00]
 *
 * --natal = "तिथि समय अक्षांश देशांतर UTC-ऑफ़सेट"
 * --at    = जिस क्षण का गोचर चाहिए (YYYY-MM-DD), --time = उस दिन का स्थानीय समय (डिफ़ॉल्ट 09:00)
 * आउटपुट: JSON — उसी क्षण की ग्रह-स्थिति, जन्म-लग्न व जन्म-चंद्र से भाव, वक्री/मार्गी, उसी क्षण की महादशा-अंतर्दशा
 */
import { getPlanetaryPositions } from './vendor/astroLogic.js';

const argv = process.argv.slice(2);
const arg = n => { const i = argv.indexOf(`--${n}`); return i >= 0 ? argv[i + 1] : undefined; };

const RASHI = ["मेष", "वृषभ", "मिथुन", "कर्क", "सिंह", "कन्या", "तुला", "वृश्चिक", "धनु", "मकर", "कुंभ", "मीन"];
const NAK = ["अश्विनी", "भरणी", "कृत्तिका", "रोहिणी", "मृगशिरा", "आर्द्रा", "पुनर्वसु", "पुष्य", "आश्लेषा", "मघा", "पूर्वाफाल्गुनी", "उत्तराफाल्गुनी", "हस्त", "चित्रा", "स्वाति", "विशाखा", "अनुराधा", "ज्येष्ठा", "मूल", "पूर्वाषाढ़ा", "उत्तराषाढ़ा", "श्रवण", "धनिष्ठा", "शतभिषा", "पूर्वाभाद्रपद", "उत्तराभाद्रपद", "रेवती"];
const PLANETS = [["sun", "सूर्य"], ["moon", "चंद्र"], ["mars", "मंगल"], ["mercury", "बुध"], ["jupiter", "गुरु"], ["venus", "शुक्र"], ["saturn", "शनि"], ["rahu", "राहु"], ["ketu", "केतु"]];
const DASHA_LORDS = ["केतु", "शुक्र", "सूर्य", "चंद्र", "मंगल", "राहु", "गुरु", "शनि", "बुध"];
const DASHA_YEARS = [7, 20, 6, 10, 7, 18, 16, 19, 17];
const DAY = 86400000, YEAR_DAYS = 365.2425;
const norm = x => ((x % 360) + 360) % 360;
const sign = n => RASHI[n - 1];
const nakOf = l => { const i = Math.floor(norm(l) / (360 / 27)); return { name: NAK[i], pada: Math.floor((norm(l) - i * (360 / 27)) / (360 / 108)) + 1 }; };
const parseSpec = s => { const [d, t, lat, lon, tz] = s.trim().split(/\s+/); return { date: d, time: t, lat: parseFloat(lat), lon: parseFloat(lon), tz: tz !== undefined ? parseFloat(tz) : 5.5 }; };
const toUTC = (date, time, tz) => { const [Y, M, D] = date.split('-').map(Number); const [H, Mi] = (time || '09:00').split(':').map(Number); return new Date(Date.UTC(Y, M - 1, D, H, Mi) - tz * 3600000); };
const fmt = ms => new Date(ms).toISOString().slice(0, 10);

function vimshottariAt(moonLon, birthMs, atMs) {
  const exact = norm(moonLon) / (360 / 27);
  const nakIdx = Math.floor(exact);
  const frac = exact - nakIdx;
  const startIdx = nakIdx % 9;
  let cursor = birthMs - DASHA_YEARS[startIdx] * frac * YEAR_DAYS * DAY;
  for (let i = 0; i < 9; i++) {
    const li = (startIdx + i) % 9;
    const spanDays = DASHA_YEARS[li] * YEAR_DAYS;
    const end = cursor + spanDays * DAY;
    if (atMs >= cursor && atMs < end) {
      const out = { mahadasha: DASHA_LORDS[li], md_from: fmt(cursor), md_to: fmt(end) };
      let aCursor = cursor;
      for (let j = 0; j < 9; j++) {
        const aj = (li + j) % 9;
        const aSpan = spanDays * (DASHA_YEARS[aj] / 120);
        const aEnd = aCursor + aSpan * DAY;
        if (atMs >= aCursor && atMs < aEnd) {
          out.antardasha = DASHA_LORDS[aj];
          out.ad_from = fmt(aCursor);
          out.ad_to = fmt(aEnd);
          // प्रत्यंतर
          let pCursor = aCursor;
          for (let k = 0; k < 9; k++) {
            const pk = (aj + k) % 9;
            const pSpan = aSpan * (DASHA_YEARS[pk] / 120);
            const pEnd = pCursor + pSpan * DAY;
            if (atMs >= pCursor && atMs < pEnd) { out.pratyantar = DASHA_LORDS[pk]; out.pd_from = fmt(pCursor); out.pd_to = fmt(pEnd); break; }
            pCursor = pEnd;
          }
          break;
        }
        aCursor = aEnd;
      }
      return out;
    }
    cursor = end;
  }
  return null;
}

const at = arg('at');
if (!at) { console.error('आवश्यक: --at YYYY-MM-DD [--time HH:MM] [--natal "तिथि समय अक्षांश देशांतर tz"]'); process.exit(2); }

let natal = null, lat = 0, lon = 0, tz = 5.5;
if (arg('natal')) {
  natal = parseSpec(arg('natal'));
  lat = natal.lat; lon = natal.lon; tz = natal.tz;
}
const atTime = arg('time') || '09:00';
const atUTC = toUTC(at, atTime, tz);
const pos = getPlanetaryPositions(atUTC, lat, lon);
const posNext = getPlanetaryPositions(new Date(atUTC.getTime() + DAY), lat, lon);

const out = { at: { local: `${at} ${atTime}`, tz, utc: atUTC.toISOString() }, ayanamsa_note: 'लाहिरी, निरयण, भू-केंद्रीय (geocentric)', transit: [] };

let natalLagnaRashi = null, natalMoonRashi = null;
if (natal) {
  const nUTC = toUTC(natal.date, natal.time, natal.tz);
  const np = getPlanetaryPositions(nUTC, natal.lat, natal.lon);
  natalLagnaRashi = Math.floor(norm(np.lagna.nirayana) / 30) + 1;
  natalMoonRashi = Math.floor(norm(np.moon.nirayana) / 30) + 1;
  out.natal = {
    lagna: sign(natalLagnaRashi),
    chandra: sign(natalMoonRashi),
    chandra_nakshatra: nakOf(np.moon.nirayana).name,
    dasha_at_this_time: vimshottariAt(np.moon.nirayana, nUTC.getTime(), atUTC.getTime())
  };
}

for (const [k, name] of PLANETS) {
  const p = pos[k]; if (!p || p.nirayana === undefined) continue;
  const l = norm(p.nirayana), r = Math.floor(l / 30) + 1;
  const prev = norm(posNext[k].nirayana);
  const retro = ['सूर्य', 'चंद्र', 'राहु', 'केतु'].includes(name) ? null : (prev < l);
  out.transit.push({
    name, rashi: sign(r), degree_in_rashi: +(l % 30).toFixed(2), nakshatra: nakOf(l).name, pada: nakOf(l).pada,
    retrograde: retro,
    house_from_natal_lagna: natalLagnaRashi ? ((r - natalLagnaRashi + 12) % 12) + 1 : null,
    house_from_natal_moon: natalMoonRashi ? ((r - natalMoonRashi + 12) % 12) + 1 : null
  });
}
// ---------- साढ़ेसाती / कंटक शनि (जन्म-चंद्र से) ----------
if (natalMoonRashi) {
  const sat = out.transit.find(t => t.name === 'शनि');
  if (sat) {
    const hm = sat.house_from_natal_moon;
    out.shani_status = {
      house_from_natal_moon: hm,
      sade_sati: [12, 1, 2].includes(hm),
      sade_sati_phase: hm === 12 ? 'प्रथम चरण (आरंभ)' : hm === 1 ? 'द्वितीय चरण (मध्य)' : hm === 2 ? 'तृतीय चरण (अंत)' : null,
      kantak_shani: [4, 8].includes(hm),
      note: 'साढ़ेसाती/कंटक शनि संघर्ष-काल है, निषेध नहीं; दशा और अन्य गोचर के साथ देखें।'
    };
  }
}

console.log(JSON.stringify(out, null, 2));
