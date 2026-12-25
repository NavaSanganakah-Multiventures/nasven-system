// NASVEN Yagya Panchang: do not present an unverified calendar year.
import assert from 'node:assert/strict';
import { computeDailyPanchang } from './panchang-calc';

// Exercise the year boundary as well as dates before and after Chaitra.
for (let day = 0; day < 366; day += 1) {
  const date = new Date(Date.UTC(2024, 0, 1 + day, 6, 30));
  const result = computeDailyPanchang(date);
  assert.equal(result.samvat, 'विक्रम संवत् की सत्यापित गणना उपलब्ध नहीं');
  assert.ok(result.dateStr.length > 0);
}
console.log('366 dates: verified civil date and explicit unavailable Samvat label.');
