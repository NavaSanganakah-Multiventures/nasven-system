/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Unit Test: Double-Entry Ledger Core & GST Split Engine
 *
 * Runs with NODE_ENV=test and needs NO database, so it can be a CI gate:
 *   npx tsx backend/tests/test-books-ledger.ts
 *
 * What it proves:
 *  1. Same-state sale produces CGST + SGST and zero IGST.
 *  2. Inter-state sale produces IGST only.
 *  3. Line totals always equal taxable + tax + cess.
 *  4. The invoice grand total is rounded to the rupee and the difference is
 *     recorded as round_off, so the ledger can still balance to the paisa.
 *  5. Per-line rates override the default rate (5% and 28% goods).
 *  6. GSTIN parsing accepts only well-formed GSTINs.
 *  7. The financial year rolls over on 1 April.
 */

import {
  computeInvoiceTotals,
  computeLine,
  fiscalYearFor,
  isInterState,
  round2,
  stateCodeFromGstin,
} from '../services/core-api/src/modules/books/books.gst';

let passed = 0;
let failed = 0;

function assert(condition: boolean, name: string, detail?: string) {
  if (condition) {
    console.log(`[PASS] ${name}`);
    passed++;
  } else {
    console.error(`[FAIL] ${name} - ${detail || 'Assertion failed'}`);
    failed++;
  }
}

function near(a: number, b: number, tolerance = 0.01): boolean {
  return Math.abs(a - b) <= tolerance;
}

// ---------------------------------------------------------------- GST split
const sameState = computeInvoiceTotals(
  [{ description: 'Consulting', qty: 1, unitPrice: 10000, gstRate: 18 }],
  { sellerStateCode: '23', placeOfSupply: '23' }
);
assert(sameState.cgstAmount === 900, 'Same state splits 18% into CGST 9%', `got ${sameState.cgstAmount}`);
assert(sameState.sgstAmount === 900, 'Same state splits 18% into SGST 9%', `got ${sameState.sgstAmount}`);
assert(sameState.igstAmount === 0, 'Same state carries no IGST', `got ${sameState.igstAmount}`);
assert(sameState.totalAmount === 11800, 'Same state grand total is ₹11,800', `got ${sameState.totalAmount}`);

const interState = computeInvoiceTotals(
  [{ description: 'Consulting', qty: 1, unitPrice: 10000, gstRate: 18 }],
  { sellerStateCode: '23', placeOfSupply: '27' }
);
assert(interState.igstAmount === 1800, 'Inter-state carries IGST 18%', `got ${interState.igstAmount}`);
assert(interState.cgstAmount === 0 && interState.sgstAmount === 0, 'Inter-state carries no CGST or SGST');

assert(isInterState('23', '27') === true, 'Different state codes are inter-state');
assert(isInterState('23', '23') === false, 'Same state code is intra-state');
assert(isInterState(null, '27') === false, 'Missing seller state defaults to intra-state');

// --------------------------------------------------------- line arithmetic
const mixed = computeInvoiceTotals(
  [
    { description: 'Book', qty: 3, unitPrice: 250, gstRate: 5 },
    { description: 'Luxury item', qty: 1, unitPrice: 5000, gstRate: 28, cessRate: 12 },
  ],
  { sellerStateCode: '23', placeOfSupply: '23' }
);
assert(mixed.taxableAmount === 5750, 'Mixed basket taxable value is ₹5,750', `got ${mixed.taxableAmount}`);
assert(near(mixed.lines[0].cgstAmount, 18.75), '5% line splits into 2.5% CGST', `got ${mixed.lines[0].cgstAmount}`);
assert(near(mixed.lines[1].cessAmount, 600), 'Cess is computed on taxable value', `got ${mixed.lines[1].cessAmount}`);

mixed.lines.forEach((line, index) => {
  const expected = round2(line.taxableAmount + line.cgstAmount + line.sgstAmount + line.igstAmount + line.cessAmount);
  assert(near(line.totalAmount, expected), `Line ${index + 1} total equals taxable + tax + cess`);
});

// ------------------------------------------------------------- rounding
const rounding = computeInvoiceTotals(
  [{ description: 'Odd amount', qty: 1, unitPrice: 999.99, gstRate: 18 }],
  { sellerStateCode: '23', placeOfSupply: '23' }
);
assert(Number.isInteger(rounding.totalAmount), 'Grand total is rounded to whole rupees', `got ${rounding.totalAmount}`);
const rebuilt = round2(rounding.taxableAmount + rounding.taxAmount + rounding.roundOff);
assert(
  near(rebuilt, rounding.totalAmount),
  'Taxable + tax + round_off equals the grand total (ledger stays balanced)',
  `${rebuilt} vs ${rounding.totalAmount}`
);

// --------------------------------------------------------------- GSTIN
assert(stateCodeFromGstin('23AAMCN2157L1Z8') === '23', 'GSTIN state code is extracted');
assert(stateCodeFromGstin('NOT-A-GSTIN') === null, 'Malformed GSTIN returns null');
assert(stateCodeFromGstin(null) === null, 'Missing GSTIN returns null');

// --------------------------------------------------------- financial year
assert(fiscalYearFor(new Date('2026-04-01')) === '2026-27', 'FY starts on 1 April', fiscalYearFor(new Date('2026-04-01')));
assert(fiscalYearFor(new Date('2026-03-31')) === '2025-26', 'FY rolls over after 31 March', fiscalYearFor(new Date('2026-03-31')));
assert(fiscalYearFor(new Date('2026-11-10')) === '2026-27', 'November belongs to the current FY');

// -------------------------------------------------- single line helper
const single = computeLine({ description: 'Service', qty: 2, unitPrice: 1000, gstRate: 12 }, false);
assert(single.taxableAmount === 2000, 'Line taxable amount multiplies qty by price');
assert(single.cgstAmount === 120 && single.sgstAmount === 120, '12% splits into 6% + 6%', `got ${single.cgstAmount}/${single.sgstAmount}`);

const empty = computeInvoiceTotals([], { sellerStateCode: '23', placeOfSupply: '23' });
assert(empty.totalAmount === 0 && empty.lines.length === 0, 'Empty invoice totals to zero without throwing');

// ---------------------------------------------------------------- summary
console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) {
  process.exit(1);
}
