#!/usr/bin/env node
/**
 * kp.mjs — केपी (कृष्णमूर्ति पद्धति): प्लेसिडस भाव-कस्प, उप-स्वामी, और केपी के चार नियमों का डेटा
 *
 * उपयोग:
 *   node kp.mjs --date 1996-08-14 --time 14:30 --lat 26.9124 --lon 75.7873 --tz 5.5
 *
 * देता है:
 *  1. 12 भाव-कस्प (प्लेसिडस, निरयण) — राशि, राशि-स्वामी, नक्षत्र-स्वामी (स्टार लॉर्ड), उप-स्वामी (सब लॉर्ड), सूक्ष्म-स्वामी
 *  2. नौ ग्रहों की राशि, नक्षत्र-स्वामी, उप-स्वामी, और कस्प-आधारित भाव
 *  3. केपी के चार नियमों का कच्चा डेटा: भाव में स्थित ग्रह, भाव-स्वामी, भाव-स्थित ग्रह के नक्षत्र में स्थित ग्रह,
 *     भाव-स्वामी के नक्षत्र में स्थित ग्रह — साथ में भाव का "सिग्निफिकेटर" क्रम
 */
import { AstroTime, SiderealTime } from 'astronomy-engine';
import { getPlanetaryPositions, getAyanamsa } from './vendor/astroLogic.js';

const argv = process.argv.slice(2);
const arg = n => { const i = argv.indexOf(`--${n}`); return i >= 0 ? argv[i + 1] : undefined; };
const date = arg('date'), time = arg('time') || '12:00';
const lat = parseFloat(arg('lat')), lon = parseFloat(arg('lon'));
const tz = arg('tz') !== undefined ? parseFloat(arg('tz')) : 5.5;
if (!date || isNaN(lat) || isNaN(lon)) { console.error('आवश्यक: --date YYYY-MM-DD --time HH:MM --lat <अक्षांश> --lon <देशांतर> [--tz 5.5]'); process.exit(2); }

const [Y, M, D] = date.split('-').map(Number);
const [H, Mi] = time.split(':').map(Number);
const birthUTC = new Date(Date.UTC(Y, M - 1, D, H, Mi) - tz * 3600000);

const RASHI = ["मेष", "वृषभ", "मिथुन", "कर्क", "सिंह", "कन्या", "तुला", "वृश्चिक", "धनु", "मकर", "कुंभ", "मीन"];
const RASHI_LORD = ["मंगल", "शुक्र", "बुध", "चंद्र", "सूर्य", "बुध", "शुक्र", "मंगल", "गुरु", "शनि", "शनि", "गुरु"];
const NAK = ["अश्विनी", "भरणी", "कृत्तिका", "रोहिणी", "मृगशिरा", "आर्द्रा", "पुनर्वसु", "पुष्य", "आश्लेषा", "मघा", "पूर्वाफाल्गुनी", "उत्तराफाल्गुनी", "हस्त", "चित्रा", "स्वाति", "विशाखा", "अनुराधा", "ज्येष्ठा", "मूल", "पूर्वाषाढ़ा", "उत्तराषाढ़ा", "श्रवण", "धनिष्ठा", "शतभिषा", "पूर्वाभाद्रपद", "उत्तराभाद्रपद", "रेवती"];
const VIM_LORDS = ["केतु", "शुक्र", "सूर्य", "चंद्र", "मंगल", "राहु", "गुरु", "शनि", "बुध"];
const VIM_YEARS = [7, 20, 6, 10, 7, 18, 16, 19, 17];
const PLANETS = [["sun", "सूर्य"], ["moon", "चंद्र"], ["mars", "मंगल"], ["mercury", "बुध"], ["jupiter", "गुरु"], ["venus", "शुक्र"], ["saturn", "शनि"], ["rahu", "राहु"], ["ketu", "केतु"]];
const norm = x => ((x % 360) + 360) % 360;
const D2R = Math.PI / 180, R2D = 180 / Math.PI;

// ---------- नक्षत्र + उप-स्वामी ----------
function starSub(lon) {
  const L = norm(lon);
  const nakIdx = Math.floor(L / (360 / 27));
  const posInNak = L - nakIdx * (360 / 27);       // 0..13°20'
  const frac = posInNak / (360 / 27);              // 0..1
  const startLord = nakIdx % 9;
  let acc = 0, sub = null, subSub = null, subFrac = null;
  for (let i = 0; i < 9; i++) {
    const li = (startLord + i) % 9;
    const span = VIM_YEARS[li] / 120;
    if (frac >= acc && frac < acc + span) { sub = VIM_LORDS[li]; subFrac = (frac - acc) / span; break; }
    acc += span;
  }
  if (sub) {
    const subLordIdx = VIM_LORDS.indexOf(sub);
    let a2 = 0;
    for (let i = 0; i < 9; i++) {
      const li = (subLordIdx + i) % 9;
      const span = VIM_YEARS[li] / 120;
      if (subFrac >= a2 && subFrac < a2 + span) { subSub = VIM_LORDS[li]; break; }
      a2 += span;
    }
  }
  return {
    nakshatra: NAK[nakIdx],
    pada: Math.floor(posInNak / (360 / 108)) + 1,
    star_lord: VIM_LORDS[startLord],
    sub_lord: sub,
    sub_sub_lord: subSub
  };
}

// ---------- प्लेसिडस कस्प (संख्यात्मक हल) ----------
const timeObj = new AstroTime(birthUTC);
const T = timeObj.tt / 36525.0;
const ayanamsa = getAyanamsa(timeObj);
const eps = (23.43929111 - 0.013004167 * T - 0.0000001639 * T * T + 0.0000005036 * T * T * T) * D2R;
const gmst = SiderealTime(timeObj);          // घंटों में
const lst = (gmst + lon / 15.0 + 24) % 24;
const RAMC = lst * 15;                        // डिग्री में

const eclToEq = (lamT) => {
  const l = lamT * D2R;
  const ra = Math.atan2(Math.sin(l) * Math.cos(eps), Math.cos(l));
  const dec = Math.asin(Math.sin(l) * Math.sin(eps));
  return { ra: norm(ra * R2D), dec: dec * R2D };
};
const semiArc = (dec) => {
  const x = Math.tan(lat * D2R) * Math.tan(dec * D2R);
  if (Math.abs(x) >= 1) return null;          // ध्रुवीय स्थिति
  return 90 + Math.asin(x) * R2D;
};
const diff180 = (a, b) => { let d = norm(a - b); return d > 180 ? d - 360 : d; };

// कस्प ११, १२, २, ३ का संख्यात्मक हल; बाकी विपरीत (१८०°) से
function solveCusp(kind) {
  let best = null;
  for (let lam = 0; lam < 360; lam += 0.25) {
    const { ra, dec } = eclToEq(lam);
    const sd = semiArc(dec);
    if (sd === null) continue;
    const sn = 180 - sd;
    const hourAngle = norm(RAMC - ra);          // 0 = मध्याह्न
    let target;
    if (kind === 11) target = norm(-sd / 3);
    else if (kind === 12) target = norm(-2 * sd / 3);
    else if (kind === 2) target = norm(-(sd + sn / 3));
    else target = norm(-(sd + 2 * sn / 3));
    const err = Math.abs(diff180(hourAngle, target));
    if (!best || err < best.err) best = { lam, err };
  }
  return best ? best.lam : null;
}

const cuspTrop = {};
cuspTrop[10] = norm(Math.atan2(Math.sin(RAMC * D2R), Math.cos(RAMC * D2R) * Math.cos(eps)) * R2D);
cuspTrop[4] = norm(cuspTrop[10] + 180);
cuspTrop[1] = norm(Math.atan2(Math.cos(RAMC * D2R), -(Math.sin(RAMC * D2R) * Math.cos(eps) + Math.tan(lat * D2R) * Math.sin(eps))) * R2D);
cuspTrop[7] = norm(cuspTrop[1] + 180);
cuspTrop[11] = solveCusp(11);
cuspTrop[12] = solveCusp(12);
cuspTrop[2] = solveCusp(2);
cuspTrop[3] = solveCusp(3);
for (const h of [11, 12, 2, 3]) cuspTrop[h + 6 <= 12 ? h + 6 : h - 6] = norm(cuspTrop[h] + 180);
for (const h of [5, 6, 8, 9]) cuspTrop[h] = norm(cuspTrop[h === 5 ? 11 : h === 6 ? 12 : h === 8 ? 2 : 3] + 180);

// ---------- निरयण कस्प ----------
const cusps = [];
for (let h = 1; h <= 12; h++) {
  const sid = norm(cuspTrop[h] - ayanamsa);
  const signNum = Math.floor(sid / 30) + 1;
  const ss = starSub(sid);
  cusps.push({
    bhava: h,
    longitude: +sid.toFixed(4),
    rashi: RASHI[signNum - 1],
    rashi_swami: RASHI_LORD[signNum - 1],
    nakshatra: ss.nakshatra,
    pada: ss.pada,
    star_lord: ss.star_lord,
    sub_lord: ss.sub_lord,
    sub_sub_lord: ss.sub_sub_lord
  });
}

// ---------- ग्रह ----------
const raw = getPlanetaryPositions(birthUTC, lat, lon);
const planetList = [];
for (const [key, name] of PLANETS) {
  const p = raw[key];
  if (!p || p.nirayana === undefined) continue;
  const L = norm(p.nirayana);
  const ss = starSub(L);
  // कस्प-आधारित भाव: कस्प i से i+1 के बीच
  let bhava = 12;
  for (let i = 1; i <= 12; i++) {
    const a = norm(cuspTrop[i] - ayanamsa);
    const b = norm(cuspTrop[i === 12 ? 1 : i + 1] - ayanamsa);
    const inArc = a < b ? (L >= a && L < b) : (L >= a || L < b);
    if (inArc) { bhava = i; break; }
  }
  planetList.push({
    name,
    longitude: +L.toFixed(4),
    rashi: RASHI[Math.floor(L / 30)],
    nakshatra: ss.nakshatra,
    pada: ss.pada,
    star_lord: ss.star_lord,
    sub_lord: ss.sub_lord,
    sub_sub_lord: ss.sub_sub_lord,
    kp_bhava: bhava
  });
}

// ---------- केपी के चार नियम — कच्चा डेटा ----------
const byName = Object.fromEntries(planetList.map(p => [p.name, p]));
const inStarOf = lord => planetList.filter(p => p.star_lord === lord).map(p => p.name);
const houses = {};
for (let h = 1; h <= 12; h++) {
  const occupants = planetList.filter(p => p.kp_bhava === h).map(p => p.name);
  const lord = cusps[h - 1].rashi_swami;
  const lordStar = byName[lord] ? byName[lord].star_lord : null;
  houses[h] = {
    cusp: { rashi: cusps[h - 1].rashi, rashi_swami: lord, star_lord: cusps[h - 1].star_lord, sub_lord: cusps[h - 1].sub_lord },
    bhava_sthit_grah: occupants,                                  // नियम 1
    bhava_swami: lord,                                            // नियम 2
    bhava_swami_ka_nakshatra_swami: lordStar,                     // नियम 4 का आधार
    bhava_sthit_grah_ke_nakshatra_me_sthit: occupants.flatMap(o => inStarOf(byName[o] ? byName[o].star_lord : '')),  // नियम 3
    bhava_swami_ke_nakshatra_me_sthit: lordStar ? inStarOf(lordStar) : [],                                            // नियम 4
    bhava_swami_sthit: byName[lord] ? { rashi: byName[lord].rashi, bhava: byName[lord].kp_bhava, star_lord: byName[lord].star_lord } : null
  };
}

console.log(JSON.stringify({
  input: { date, time, tz, lat, lon, utc: birthUTC.toISOString() },
  method_note: 'केपी: प्लेसिडस भाव-कस्प (निरयण, लाहिरी), उप-स्वामी विंशोत्तरी अनुपात से। ग्रह भू-केंद्रीय।',
  cusps,
  planets: planetList,
  kp_rules_data: houses,
  cusp_checks: {
    ascendant_matches: Math.abs(diff180(norm(cuspTrop[1] - ayanamsa), norm(raw.lagna.nirayana))) < 0.5,
    ascendant_kp: +norm(cuspTrop[1] - ayanamsa).toFixed(4),
    ascendant_engine: +norm(raw.lagna.nirayana).toFixed(4),
    mc: +norm(cuspTrop[10] - ayanamsa).toFixed(4)
  }
}, null, 2));
