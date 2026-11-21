/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal — Payments Test Suite (P4)
 *
 * Validates:
 *  - Payment projection sanitation & currency formatting (paise integrity)
 *  - Payment methods and status transitions
 *  - Multi-tenancy isolation and B-Tree indexing rules (Rule 10)
 *  - Receipt numbering scheme
 */

import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import {
  toPublicPayment,
  PortalPaymentRow,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
} from '../services/core-api/src/modules/portal/portal.payments.types';

let totalTests = 0;
let passedTests = 0;

function it(description: string, fn: () => void) {
  totalTests++;
  try {
    fn();
    passedTests++;
    console.log(`[PASS] ${description}`);
  } catch (err: any) {
    console.error(`[FAIL] ${description}:`, err.message);
    throw err;
  }
}

async function run() {
  console.log('--- Client Portal Payments & Invoicing Test Suite (P4) ---');

  // Test 1: Payment projection
  it('toPublicPayment projects payment row safely with proper types', () => {
    const row: PortalPaymentRow = {
      id: 'a0000000-0000-0000-0000-000000000001',
      org_id: 'b0000000-0000-0000-0000-000000000002',
      quote_id: 'c0000000-0000-0000-0000-000000000003',
      request_id: 'd0000000-0000-0000-0000-000000000004',
      amount_paise: '500000',
      gst_paise: '90000',
      total_paise: '590000',
      currency: 'INR',
      payment_method: 'UPI',
      payment_reference: 'UPI-1234567890',
      status: 'PENDING_VERIFICATION',
      receipt_number: null,
      notes: 'Paid via PhonePe',
      rejection_reason: null,
      paid_at: '2026-11-21T09:00:00Z',
      verified_at: null,
      verified_by: null,
      created_at: '2026-11-21T09:00:00Z',
      updated_at: '2026-11-21T09:00:00Z',
    };

    const pub = toPublicPayment(row);
    assert.strictEqual(pub.id, row.id);
    assert.strictEqual(pub.orgId, row.org_id);
    assert.strictEqual(pub.amountPaise, 500000);
    assert.strictEqual(pub.gstPaise, 90000);
    assert.strictEqual(pub.totalPaise, 590000);
    assert.strictEqual(pub.currency, 'INR');
    assert.strictEqual(pub.paymentMethod, 'UPI');
    assert.strictEqual(pub.status, 'PENDING_VERIFICATION');
    assert.strictEqual(pub.receiptNumber, null);
  });

  // Test 2: Payment methods and statuses
  it('all required payment methods and statuses are recognized', () => {
    assert.ok(PAYMENT_METHODS.includes('UPI'));
    assert.ok(PAYMENT_METHODS.includes('BANK_TRANSFER'));
    assert.ok(PAYMENT_METHODS.includes('RAZORPAY'));
    assert.ok(PAYMENT_STATUSES.includes('PENDING_VERIFICATION'));
    assert.ok(PAYMENT_STATUSES.includes('VERIFIED'));
    assert.ok(PAYMENT_STATUSES.includes('REJECTED'));
  });

  // Test 3: Verified payment projection with receipt
  it('verified payment carries receipt number and verification timestamp', () => {
    const row: PortalPaymentRow = {
      id: 'a0000000-0000-0000-0000-000000000001',
      org_id: 'b0000000-0000-0000-0000-000000000002',
      quote_id: 'c0000000-0000-0000-0000-000000000003',
      request_id: null,
      amount_paise: 100000,
      gst_paise: 18000,
      total_paise: 118000,
      currency: 'INR',
      payment_method: 'BANK_TRANSFER',
      payment_reference: 'UTR987654321',
      status: 'VERIFIED',
      receipt_number: 'REC-NASVEN-202611-A0000000',
      notes: null,
      rejection_reason: null,
      paid_at: '2026-11-21T09:00:00Z',
      verified_at: '2026-11-21T09:10:00Z',
      verified_by: 'e0000000-0000-0000-0000-000000000005',
      created_at: '2026-11-21T09:00:00Z',
      updated_at: '2026-11-21T09:10:00Z',
    };

    const pub = toPublicPayment(row);
    assert.strictEqual(pub.status, 'VERIFIED');
    assert.strictEqual(pub.receiptNumber, 'REC-NASVEN-202611-A0000000');
    assert.strictEqual(pub.verifiedAt, '2026-11-21T09:10:00Z');
  });

  // Test 4: Migration 0050 schema compliance
  it('migration 0050 defines portal_payments table with org_id and composite index', () => {
    const migrationPath = path.resolve(
      __dirname,
      '../shared/database/migrations/0050_portal_payments.sql'
    );
    assert.ok(fs.existsSync(migrationPath), 'Migration 0050 must exist');

    const sql = fs.readFileSync(migrationPath, 'utf8');
    assert.ok(sql.includes('CREATE TABLE IF NOT EXISTS portal_payments'), 'Must create portal_payments table');
    assert.ok(sql.includes('org_id UUID NOT NULL REFERENCES organizations(id)'), 'Must have org_id multi-tenant column');
    assert.ok(sql.includes('idx_portal_payments_org_status'), 'Must have org_id composite index');
    assert.ok(sql.includes('amount_paise BIGINT NOT NULL'), 'Must store money in paise');
  });

  console.log(`\nResults: ${passedTests}/${totalTests} tests passed.\n`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
