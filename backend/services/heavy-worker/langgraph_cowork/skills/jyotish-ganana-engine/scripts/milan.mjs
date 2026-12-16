#!/usr/bin/env node
/**
 * milan.mjs — अष्टकूट गुण मिलान (वर + कन्या)
 *
 * उपयोग:
 *   node milan.mjs --boy "1992-03-03 23:15 18.5204 73.8567 5.5" --girl "1996-08-14 14:30 26.9124 75.7873 5.5"
 *   (प्रत्येक: जन्म-तिथि YYYY-MM-DD, स्थानीय समय HH:MM, अक्षांश, देशांतर, UTC ऑफसेट)
 * आउटपुट: JSON (अष्टकूट अंक, दोष, परिहार, निष्कर्ष)
 */
import { calculateAdvancedAshtakootMilan } from './vendor/matchmakingLogic.js';

const argv = process.argv.slice(2);
const arg = name => { const i = argv.indexOf(`--${name}`); return i >= 0 ? argv[i + 1] : undefined; };

function toProfile(spec) {
  if (!spec) return null;
  const [date, time, lat, lon] = spec.trim().split(/\s+/);
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = (time || '12:00').split(':').map(Number);
  const ampm = hh >= 12 ? 'PM' : 'AM';
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  const pad = n => String(n).padStart(2, '0');
  return {
    dateIST: `${pad(d)}/${pad(m)}/${y}, ${pad(h12)}:${pad(mm)}:00 ${ampm}`,
    lat: parseFloat(lat),
    lon: parseFloat(lon)
  };
}

const boy = toProfile(arg('boy'));
const girl = toProfile(arg('girl'));
if (!boy || !girl) {
  console.error('आवश्यक: --boy "YYYY-MM-DD HH:MM lat lon tz" --girl "YYYY-MM-DD HH:MM lat lon tz"');
  process.exit(2);
}

const res = await calculateAdvancedAshtakootMilan(boy, girl);
console.log(JSON.stringify(res, null, 2));
