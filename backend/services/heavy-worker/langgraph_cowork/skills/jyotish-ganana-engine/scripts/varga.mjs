#!/usr/bin/env node
/**
 * varga.mjs — वर्ग कुंडली: एक वर्ग, या सोलह वर्ग (षोडशवर्ग) एक साथ
 *
 * उपयोग:
 *   node varga.mjs --date 1996-08-14 --time 14:30 --lat 26.9124 --lon 75.7873 --varga 10
 *   node varga.mjs --date 1996-08-14 --time 14:30 --lat 26.9124 --lon 75.7873 --all
 *
 * --all = सोलह वर्ग (D1, D2, D3, D4, D7, D9, D10, D12, D16, D20, D24, D27, D30, D40, D45, D60)
 *         प्रत्येक का लग्न, नौ ग्रहों की वर्ग-राशि व वर्ग-भाव, भाव-स्वामी
 * आउटपुट: JSON (भू-केंद्रीय, लाहिरी निरयण)
 */
import { getPlanetaryPositions } from './vendor/astroLogic.js';
import { calculateVarga } from './vendor/vargaLogic.js';

const argv = process.argv.slice(2);
const arg = n => { const i = argv.indexOf(`--${n}`); return i >= 0 ? argv[i + 1] : undefined; };
const date = arg('date'), time = arg('time') || '12:00';
const lat = parseFloat(arg('lat')), lon = parseFloat(arg('lon'));
const tz = arg('tz') !== undefined ? parseFloat(arg('tz')) : 5.5;
const ALL = argv.includes('--all');
const vargaNum = parseInt(arg('varga') || '9', 10);
const VALID = [1, 2, 3, 4, 7, 9, 10, 12, 16, 20, 24, 27, 30, 40, 45, 60];
const NAMES = { 1: 'राशि', 2: 'होरा', 3: 'द्रेष्काण', 4: 'चतुर्थांश', 7: 'सप्तांश', 9: 'नवांश', 10: 'दशांश', 12: 'द्वादशांश', 16: 'षोडशांश', 20: 'विंशांश', 24: 'चतुर्विंशांश', 27: 'सप्तविंशांश (भांश)', 30: 'त्रिंशांश', 40: 'खवेदांश', 45: 'अक्षवेदांश', 60: 'षष्ट्यंश' };
const RASHI_LORD = ["मंगल", "शुक्र", "बुध", "चंद्र", "सूर्य", "बुध", "शुक्र", "मंगल", "गुरु", "शनि", "शनि", "गुरु"];
const PLANETS = [['sun', 'सूर्य'], ['moon', 'चंद्र'], ['mars', 'मंगल'], ['mercury', 'बुध'], ['jupiter', 'गुरु'], ['venus', 'शुक्र'], ['saturn', 'शनि'], ['rahu', 'राहु'], ['ketu', 'केतु']];

if (!date || isNaN(lat) || isNaN(lon)) { console.error('आवश्यक: --date YYYY-MM-DD --lat <अक्षांश> --lon <देशांतर> [--varga 9 | --all]'); process.exit(2); }
if (!ALL && !VALID.includes(vargaNum)) { console.error('अमान्य वर्ग। उपलब्ध: ' + VALID.join(', ')); process.exit(2); }

const [Y, M, D] = date.split('-').map(Number);
const [H, Mi] = time.split(':').map(Number);
const birthUTC = new Date(Date.UTC(Y, M - 1, D, H, Mi) - tz * 3600000);
const raw = getPlanetaryPositions(birthUTC, lat, lon);
const norm = x => ((x % 360) + 360) % 360;

function buildVarga(v) {
  const lagnaV = calculateVarga(norm(raw.lagna.nirayana), v);
  const out = {
    varga: `D${v}`,
    name: NAMES[v],
    lagna: { rashi: lagnaV.rashiName, rashi_num: lagnaV.rashiNum, lord: lagnaV.rashiLord },
    bhava_lords: {},
    planets: []
  };
  for (let h = 1; h <= 12; h++) {
    const signNum = ((lagnaV.rashiNum - 1 + h - 1) % 12) + 1;
    out.bhava_lords[h] = RASHI_LORD[signNum - 1];
  }
  for (const [key, name] of PLANETS) {
    const p = raw[key];
    if (!p || p.nirayana === undefined) continue;
    const vv = calculateVarga(norm(p.nirayana), v);
    out.planets.push({
      name,
      rashi: vv.rashiName,
      rashi_num: vv.rashiNum,
      bhav: ((vv.rashiNum - lagnaV.rashiNum + 12) % 12) + 1
    });
  }
  out.houses = {};
  for (let h = 1; h <= 12; h++) out.houses[h] = out.planets.filter(p => p.bhav === h).map(p => p.name);
  return out;
}

const meta = {
  input: { date, time, tz, lat, lon, utc: birthUTC.toISOString() },
  note: 'सभी वर्ग भू-केंद्रीय निरयण अंशों से, पराशरी विधि। भाव पूर्ण-राशि (वर्ग-लग्न से)।',
  method: 'D1 राशि · D2 होरा · D3 द्रेष्काण · D4 चतुर्थांश · D7 सप्तांश · D9 नवांश · D10 दशांश · D12 द्वादशांश · D16 षोडशांश · D20 विंशांश · D24 चतुर्विंशांश · D27 भांश · D30 त्रिंशांश · D40 खवेदांश · D45 अक्षवेदांश · D60 षष्ट्यंश'
};

if (ALL) {
  const charts = {};
  for (const v of VALID) charts[`D${v}`] = buildVarga(v);
  const d9 = charts['D9'];
  console.log(JSON.stringify({
    ...meta,
    vargas: charts,
    navansh_highlight: {
      lagna: d9.lagna,
      saptam_bhav: {
        rashi: calculateVarga((((d9.lagna.rashi_num - 1 + 6) % 12)) * 30 + 15, 1).rashiName,
        lord: RASHI_LORD[((d9.lagna.rashi_num - 1 + 6) % 12)],
        occupants: d9.houses[7]
      },
      navansh_lagna_lord_house_in_d9: (() => {
        const lord = d9.lagna.lord;
        const pl = d9.planets.find(x => x.name === lord);
        return pl ? { lord, d9_rashi: pl.rashi, d9_bhav: pl.bhav } : null;
      })(),
      note: 'D9 का विस्तृत विवाह-विश्लेषण kundli.mjs के d9 ब्लॉक और विवाह-पद्धति से करें।'
    }
  }, null, 2));
} else {
  console.log(JSON.stringify({ ...meta, ...buildVarga(vargaNum) }, null, 2));
}
