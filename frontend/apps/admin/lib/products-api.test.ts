import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ProductConflictError, ReauthRequiredError, conflictMessage, diffProduct, formatRupees, paiseToRupeeInput, productsApi, rupeesToPaise,
  type AdminProduct,
} from './products-api';

const product: AdminProduct = {
  product_code: 'fixture_report', name: 'Fixture', product_kind: 'astrology_report', amount_paise: 50000,
  currency: 'INR', status: 'ACTIVE', report_units: 2, updated_at: '2030-01-01T00:00:00.000001Z',
};

test('rupees convert to paise with integer math and a Rs 1 floor', () => {
  assert.deepEqual(rupeesToPaise('499'), { ok: true, paise: 49900 });
  assert.deepEqual(rupeesToPaise(' ₹499.5 '), { ok: true, paise: 49950 });
  assert.deepEqual(rupeesToPaise('0.29'), { ok: false, message: 'मूल्य कम से कम ₹1 होना चाहिए।' });
  assert.deepEqual(rupeesToPaise('1'), { ok: true, paise: 100 });
  assert.deepEqual(rupeesToPaise('1.10'), { ok: true, paise: 110 });
  assert.deepEqual(rupeesToPaise('19.99'), { ok: true, paise: 1999 }, 'no float drift');
  assert.deepEqual(rupeesToPaise('10000000'), { ok: true, paise: 1_000_000_000 });
  for (const bad of ['', '0', '0.99', '-5', '1.234', '1e3', 'abc', '10000000.01', '100000000', '1,000']) {
    assert.equal(rupeesToPaise(bad).ok, false, `"${bad}" must be refused`);
  }
});

test('display helpers', () => {
  assert.equal(paiseToRupeeInput(49900), '499');
  assert.equal(paiseToRupeeInput(49905), '499.05');
  assert.equal(formatRupees(5_000_000), '₹50,000');
  assert.equal(formatRupees(1_00_00_000), '₹1,00,000');
  assert.equal(formatRupees(150), '₹1.50');
});

test('diffProduct sends only real changes and never units for non-reports', () => {
  assert.deepEqual(diffProduct(product, { amount_paise: 50000, status: 'ACTIVE', report_units: 2 }), {});
  assert.deepEqual(diffProduct(product, { amount_paise: 75000, status: 'ARCHIVED', report_units: 5 }),
    { amount_paise: 75000, status: 'ARCHIVED', report_units: 5 });
  assert.deepEqual(diffProduct({ ...product, report_units: null }, { amount_paise: 100, status: 'ACTIVE', report_units: 7 }),
    { amount_paise: 100 });
});

test('update sends a PATCH with expected_updated_at and maps known error codes', async () => {
  const original = globalThis.fetch;
  const calls: Array<{ path: string; init?: RequestInit }> = [];
  try {
    globalThis.fetch = async (path, init) => {
      calls.push({ path: String(path), init });
      return Response.json({ success: true, data: { product: { ...product, amount_paise: 75000 } } });
    };
    const updated = await productsApi.update('fixture-bearer', product, { amount_paise: 75000 });
    assert.equal(updated.amount_paise, 75000);
    assert.equal(calls[0].path, '/api/v1/payments/admin/products/fixture_report');
    assert.equal(calls[0].init?.method, 'PATCH');
    assert.deepEqual(JSON.parse(String(calls[0].init?.body)), { amount_paise: 75000, expected_updated_at: product.updated_at });
    assert.equal(new Headers(calls[0].init?.headers).get('authorization'), 'Bearer fixture-bearer');

    const fail = (status: number, code: string) => {
      globalThis.fetch = async () => Response.json({ success: false, error: { code, message: 'server-side detail' } }, { status });
    };
    fail(401, 'REAUTH_REQUIRED');
    await assert.rejects(productsApi.update('t', product, { amount_paise: 200 }), ReauthRequiredError);
    fail(409, 'PRODUCT_CHANGED');
    await assert.rejects(productsApi.update('t', product, { amount_paise: 200 }), ProductConflictError);
    fail(400, 'VALIDATION_FAILED');
    await assert.rejects(productsApi.update('t', product, { amount_paise: 200 }), (e: Error) => !e.message.includes('server-side detail'));
    fail(403, 'FORBIDDEN_IP_RESTRICTED');
    await assert.rejects(productsApi.list('t'), /सुपरएडमिन/);
  } finally { globalThis.fetch = original; }
});

test('conflict message quotes the refused change without echoing server text', () => {
  const msg = conflictMessage({ amount_paise: 75000, status: 'ARCHIVED', report_units: 5 });
  assert.match(msg, /किसी और ने/);
  assert.match(msg, /₹750/);
  assert.match(msg, /स्थिति संग्रहित/);
  assert.match(msg, /PDF 5/);
  assert.doesNotMatch(conflictMessage({}), /आपका प्रयास/);
});

test('refresh returns the current row (new updated_at) so a retry is not stale again, or null when gone', async () => {
  const original = globalThis.fetch;
  const newer = { ...product, amount_paise: 60000, updated_at: '2030-01-01T00:00:00.000009Z' };
  try {
    globalThis.fetch = async () => Response.json({ success: true, data: { products: [newer] } });
    const fresh = await productsApi.refresh('t', 'fixture_report');
    assert.equal(fresh.product?.updated_at, newer.updated_at);
    assert.equal(fresh.product?.amount_paise, 60000);
    assert.equal(fresh.rows.length, 1);
    assert.equal((await productsApi.refresh('t', 'other_code')).product, null);
  } finally { globalThis.fetch = original; }
});
