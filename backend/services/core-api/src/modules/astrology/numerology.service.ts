/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Numerology Service (Moolank / Bhagyank / Namank)
 * Ported from astrology-api reference: functions/api/numerology.js
 */

export interface NumerologyInput {
  year: number;
  month: number;
  day: number;
  name?: string;
}

export interface NumerologyResult {
  radicalNumber: number;
  destinyNumber: number;
  nameNumber: number | null;
  details: { moolank: number; bhagyank: number; namank: number | null };
}

const CHALDEAN_MAP: Record<string, number> = {
  a: 1, i: 1, j: 1, q: 1, y: 1,
  b: 2, k: 2, r: 2,
  c: 3, g: 3, l: 3, s: 3,
  d: 4, m: 4, t: 4,
  e: 5, h: 5, n: 5, x: 5,
  u: 6, v: 6, w: 6,
  o: 7, z: 7,
  f: 8, p: 8,
};

function safeDigitString(value: number): string {
  const n = Number(value);
  if (!Number.isFinite(n) || Math.abs(n) > 1e15) return '0';
  return Math.trunc(Math.abs(n)).toString().replace(/\D/g, '') || '0';
}

function reduceToSingleDigit(num: number): number {
  let sum = Number(safeDigitString(num));
  while (sum > 9) {
    sum = sum
      .toString()
      .split('')
      .reduce((acc, digit) => acc + parseInt(digit, 10), 0);
  }
  return sum;
}

function digitSum(value: number): number {
  return safeDigitString(value)
    .split('')
    .reduce((acc, d) => acc + parseInt(d, 10), 0);
}

export function calculateNumerology(input: NumerologyInput): NumerologyResult {
  const { year, month, day, name = '' } = input;

  const radicalNumber = reduceToSingleDigit(day);
  const destinyNumber = reduceToSingleDigit(digitSum(day) + digitSum(month) + digitSum(year));

  let nameNumber: number | null = null;
  if (name && typeof name === 'string' && name.trim() !== '') {
    const cleanName = name.toLowerCase().replace(/[^a-z]/g, '');
    let nameSum = 0;
    for (let i = 0; i < cleanName.length; i++) {
      nameSum += CHALDEAN_MAP[cleanName[i]] || 0;
    }
    nameNumber = reduceToSingleDigit(nameSum);
  }

  return {
    radicalNumber,
    destinyNumber,
    nameNumber,
    details: { moolank: radicalNumber, bhagyank: destinyNumber, namank: nameNumber },
  };
}