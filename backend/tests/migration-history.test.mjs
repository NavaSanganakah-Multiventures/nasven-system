import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verify } from '../scripts/ci/check-migration-history.mjs';

const file = '100644 blob abc';
const base = new Map([['0034_old.sql', file], ['0036_next.sql', file]]);

test('preserves historical gaps and accepts new migrations', () => {
  verify(base, new Map(base).set('0037_product.sql', file));
});
test('rejects edits, deletion, rename and duplicate or reused numbers', () => {
  const deleted = new Map(base);
  deleted.delete('0034_old.sql');
  assert.throws(() => verify(base, deleted), /Immutable/);
  assert.throws(() => verify(base, deleted.set('0034_other.sql', file)), /Immutable/);
  assert.throws(() => verify(base, new Map(base).set('0036_next.sql', file + '1')), /Immutable/);
  assert.throws(() => verify(base, new Map(base).set('0035_late.sql', file)), /Out-of-order/);
  assert.throws(() => verify(base, new Map(base).set('0037_a.sql', file).set('0037_b.sql', file)), /Duplicate/);
  assert.throws(() => verify(base, new Map(base).set('0037_link.sql', '120000 blob abc')), /regular/);
});
