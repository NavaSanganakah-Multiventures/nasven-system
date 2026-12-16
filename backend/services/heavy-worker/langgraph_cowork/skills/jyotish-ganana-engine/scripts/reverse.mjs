#!/usr/bin/env node
/**
 * reverse.mjs — रिवर्स गणना: कब कोई ग्रह किसी राशि/नक्षत्र/अंश में होगा (भू-केंद्रीय)
 *
 * उपयोग:
 *   node reverse.mjs --planets jupiter:9 --from 2028 --to 2032
 *   node reverse.mjs --planets saturn:7,rahu:7 --from 2026 --to 2030
 *   node reverse.mjs --planets venus:120-130 --from 2026 --to 2027        (अंश-सीमा, 0-360)
 *   node reverse.mjs --planets moon:22 --from 2027 --to 2027              (नक्षत्र क्रमांक 1-27)
 *
 * संकेत: --planets "ग्रह:संख्या" — 1-12 = राशि, 13-39 = ? (नहीं), 100+ = अंश।
 * सरल नियम: मान 1-12 → राशि; 13-27 → राशि नहीं, इसलिए अंश/नक्षत्र के लिए स्पष्ट रूप दें:
 *   राशि: jupiter:9            नक्षत्र: jupiter:n5        अंश: jupiter:120-130
 * --from/--to = वर्ष (आरंभ से अंत तक)
 * आउटपुट: JSON (मिली तिथियाँ, प्रत्येक मिलान का आरंभ-अंत)
 */
import { getPlanetaryPositions } from './vendor/astroLogic.js';

const argv = process.argv.slice(2);
const arg = n => { const i = argv.indexOf(`--${n}`); return i >= 0 ? argv[i + 1] : undefined; };
const RASHI = ["मेष", "वृषभ", "मिथुन", "कर्क", "सिंह", "कन्या", "तुला", "वृश्चिक", "धनु", "मकर", "कुंभ", "मीन"];
const MAP = { sun: 'sun', surya: 'sun', moon: 'moon', chandra: 'moon', mars: 'mars', mangal: 'mars', mercury: 'mercury', budh: 'mercury', jupiter: 'jupiter', guru: 'jupiter', venus: 'venus', shukra: 'venus', saturn: 'saturn', shani: 'saturn', rahu: 'rahu', ketu: 'ketu' };
const norm = x => ((x % 360) + 360) % 360;

const spec = arg('planets'), fromY = parseInt(arg('from'), 10), toY = parseInt(arg('to'), 10);
if (!spec || !fromY || !toY) { console.error('आवश्यक: --planets "guru:9" --from 2028 --to 2032  (राशि 1-12, नक्षत्र n1-n27, अंश 0-360 या सीमा 120-130)'); process.exit(2); }

const targets = spec.split(',').map(s => {
  const [name, val] = s.split(':');
  const key = MAP[name.trim().toLowerCase()];
  if (!key) throw new Error('अज्ञात ग्रह: ' + name);
  let test;
  if (val.startsWith('n')) { const n = parseInt(val.slice(1), 10); test = lon => Math.floor(norm(lon) / (360 / 27)) + 1 === n; }
  else if (val.includes('-')) { const [a, b] = val.split('-').map(Number); test = lon => norm(lon) >= a && norm(lon) <= b; }
  else { const r = parseInt(val, 10); test = lon => Math.floor(norm(lon) / 30) + 1 === r; }
  return { key, val, test };
});

const results = {};
for (const t of targets) results[`${t.key}:${t.val}`] = [];

const start = Date.UTC(fromY, 0, 1);
const end = Date.UTC(toY + 1, 0, 1);
let cursor = start;
let open = targets.map(() => null);

while (cursor < end) {
  const pos = getPlanetaryPositions(new Date(cursor), 0, 0);
  targets.forEach((t, i) => {
    const p = pos[t.key];
    if (!p || p.nirayana === undefined) return;
    const hit = t.test(p.nirayana);
    const key = `${t.key}:${t.val}`;
    if (hit && open[i] === null) { open[i] = cursor; }
    if (!hit && open[i] !== null) {
      results[key].push({ from: new Date(open[i]).toISOString().slice(0, 10), to: new Date(cursor - 86400000).toISOString().slice(0, 10) });
      open[i] = null;
    }
  });
  cursor += 86400000;
}
targets.forEach((t, i) => {
  if (open[i] !== null) results[`${t.key}:${t.val}`].push({ from: new Date(open[i]).toISOString().slice(0, 10), to: new Date(end - 86400000).toISOString().slice(0, 10) });
});

console.log(JSON.stringify({
  note: 'भू-केंद्रीय (geocentric), लाहिरी निरयण। राशि-क्रम: ' + RASHI.join(', '),
  range: `${fromY}-01-01 → ${toY}-12-31`,
  windows: results
}, null, 2));
