#!/usr/bin/env node
/**
 * bnn.mjs — भृगु नंदी नाड़ी (BNN) आधारित योग, करियर-विवाह फल व समय
 *
 * उपयोग:
 *   node bnn.mjs --date 1996-08-14 --time 14:30 --gender female [--age 30]
 *   (समय भारतीय समय IST में माना जाता है; --age = लक्ष्य आयु, समय-फल के लिए)
 * आउटपुट: JSON (योग, करियर-विवाह फल, समय)
 */
import { getBhriguYogas, getBhriguCareerAndMarriage, getBhriguTiming } from './vendor/bnnLogic.js';

const argv = process.argv.slice(2);
const arg = n => { const i = argv.indexOf(`--${n}`); return i >= 0 ? argv[i + 1] : undefined; };
const date = arg('date'), time = arg('time') || '12:00';
const gender = (arg('gender') || 'female').toLowerCase();
const age = arg('age') ? parseFloat(arg('age')) : null;
if (!date) { console.error('आवश्यक: --date YYYY-MM-DD [--time HH:MM] [--gender male|female] [--age 30]'); process.exit(2); }

const ist = `${date}T${time.length === 5 ? time : '12:00'}:00`; // YYYY-MM-DDTHH:mm:ss (IST)

const out = { input: { ist, gender, age } };
try { out.yogas = getBhriguYogas(ist); } catch (e) { out.yogas = { error: String(e) }; }
try { out.career_marriage = getBhriguCareerAndMarriage(ist, gender); } catch (e) { out.career_marriage = { error: String(e) }; }
if (age !== null) { try { out.timing = getBhriguTiming(ist, age); } catch (e) { out.timing = { error: String(e) }; } }
console.log(JSON.stringify(out, null, 2));
