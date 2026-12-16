#!/usr/bin/env node
/**
 * muhurat.mjs — विवाह मुहूर्त खोज (दी गई अवधि में शुभ दिन)
 *
 * उपयोग:
 *   node muhurat.mjs --boy "1992-03-03 23:15 18.5204 73.8567" --girl "1996-08-14 14:30 26.9124 75.7873" \
 *                    --from 2026-11-15 --to 2027-02-15 --lat 26.9124 --lon 75.7873
 * (अवधि अधिकतम 180 दिन; लैट/लॉन = विवाह-स्थान)
 * आउटपुट: JSON (शुभ तिथियाँ, अंक, कारण)
 */
import { calculateVivahMuhurat } from './vendor/muhuratLogic.js';

const argv = process.argv.slice(2);
const arg = name => { const i = argv.indexOf(`--${name}`); return i >= 0 ? argv[i + 1] : undefined; };

function person(spec) {
  if (!spec) return {};
  const [date, time, lat, lon] = spec.trim().split(/\s+/);
  const [year, month, day] = date.split('-').map(Number);
  const [hour, minute] = (time || '12:00').split(':').map(Number);
  return { year, month, day, hour, minute, latitude: parseFloat(lat), longitude: parseFloat(lon) };
}

const boy = person(arg('boy'));
const girl = person(arg('girl'));
const from = arg('from'), to = arg('to');
const lat = parseFloat(arg('lat')), lon = parseFloat(arg('lon'));
if (!from || !to || isNaN(lat) || isNaN(lon)) {
  console.error('आवश्यक: --boy "YYYY-MM-DD HH:MM lat lon" --girl "..." --from YYYY-MM-DD --to YYYY-MM-DD --lat <अक्षांश> --lon <देशांतर>');
  process.exit(2);
}

const res = await calculateVivahMuhurat(boy, girl, from, to, lat, lon);
console.log(JSON.stringify(res, null, 2));
