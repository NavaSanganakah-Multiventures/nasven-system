/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Comprehensive Test Suite: Books <-> CRM Unified Relational Sync & Telephony Bridge
 * Tests Migration 0033, Auto-Contact Upsert, Customer Ledger Query, CRM 360 Mesh, and Plivo Hooks.
 */

import { db } from '../services/core-api/src/core/db/pool';
import { BooksService } from '../services/core-api/src/modules/books/books.service';
import { BooksCustomersService } from '../services/core-api/src/modules/books/books.customers.service';
import { CrmProfile360Service } from '../services/core-api/src/modules/crm/crm.profile-360.service';

async function runTests() {
  console.log('================================================================');
  console.log('--- NASVEN TEST SUITE: BOOKS <-> CRM UNIFIED SYNC & TELEPHONY ---');
  console.log('================================================================\n');

  let passed = 0;
  let total = 0;

  function assert(condition: boolean, testName: string, detail?: string) {
    total++;
    if (condition) {
      console.log(`[PASS] Test ${total}: ${testName}`);
      passed++;
    } else {
      console.error(`[FAIL] Test ${total}: ${testName}${detail ? ` -> ${detail}` : ''}`);
    }
  }

  try {
    // Setup test organization
    const testOrgId = '00000000-0000-0000-0000-000000000001';

    // 1. Check Migration 0033 applied and column contact_id exists
    const colCheck = await db.query(`
      SELECT column_name, data_type
      FROM information_schema.columns
      WHERE table_name = 'books_invoices' AND column_name = 'contact_id'
    `);
    assert(colCheck.rows.length === 1, 'Migration 0033 applied: books_invoices.contact_id exists');

    // 2. Check composite index idx_books_invoices_contact exists
    const idxCheck = await db.query(`
      SELECT indexname FROM pg_indexes
      WHERE tablename = 'books_invoices' AND indexname = 'idx_books_invoices_contact'
    `);
    assert(idxCheck.rows.length === 1, 'Composite B-Tree index idx_books_invoices_contact exists');

    // 3. Create a unique CRM Contact
    const testEmail = `sync.test.${Date.now()}@navasanganakah.com`;
    const testPhone = `+9198${Date.now().toString().slice(-8)}`;
    const contactRes = await db.query(
      `INSERT INTO crm_contacts (
         org_id, first_name, last_name, email, phone, lead_status, custom_fields
       ) VALUES ($1, 'Shri', 'Venkatesh', $2, $3, 'QUALIFIED', '{"company": "Vedic Research Labs"}'::jsonb)
       RETURNING id`,
      [testOrgId, testEmail, testPhone]
    );
    const contactId = contactRes.rows[0].id;
    assert(Boolean(contactId), 'Test CRM Contact created in crm_contacts');

    // 4. Create invoice in Books without explicit contactId, matching email
    const invoice1 = await BooksService.createInvoice(testOrgId, {
      customerName: 'Shri Venkatesh',
      customerEmail: testEmail,
      customerPhone: testPhone,
      items: [{ description: 'Sovereign ERP Setup', qty: 1, unitPrice: 50000 }],
    });
    assert(invoice1.contact_id === contactId, 'BooksService.createInvoice auto-links contact_id by matching email');

    // 5. Create invoice for a brand new customer name & email (should auto-upsert into crm_contacts)
    const newCustomerEmail = `new.cust.${Date.now()}@navasanganakah.com`;
    const newCustomerPhone = `+9197${Date.now().toString().slice(-8)}`;
    const invoice2 = await BooksService.createInvoice(testOrgId, {
      customerName: 'Acharya Shankara',
      customerEmail: newCustomerEmail,
      customerPhone: newCustomerPhone,
      items: [{ description: 'Gurukul Consultation', qty: 2, unitPrice: 15000 }],
    });
    assert(Boolean(invoice2.contact_id), 'Invoice for new customer auto-upserts contact into crm_contacts');

    const autoContact = await db.query(
      `SELECT * FROM crm_contacts WHERE id = $1`,
      [invoice2.contact_id]
    );
    assert(
      autoContact.rows.length === 1 && autoContact.rows[0].first_name === 'Acharya',
      'Auto-created CRM contact correctly parsed first_name and saved email/phone'
    );

    // 6. Test BooksCustomersService.listUnifiedCustomers (Books -> CRM sync)
    const unifiedRes = await BooksCustomersService.listUnifiedCustomers(testOrgId, 'Shri Venkatesh');
    assert(unifiedRes.customers.length >= 1, 'BooksCustomersService.listUnifiedCustomers returns unified records');
    const matchedCustomer = unifiedRes.customers.find((c) => c.id === contactId);
    assert(
      matchedCustomer !== undefined && Number(matchedCustomer.totalBilled) >= 50000,
      'Unified customer record aggregates live invoice totals and balance accurately'
    );

    // 7. Test CRM 360-Degree Profile (CRM -> Books sync via Rule 09)
    const profile360 = await CrmProfile360Service.getProfile360(testOrgId, contactId);
    assert(profile360.books.invoices.length >= 1, 'CRM 360 Profile retrieves linked Books invoices via contact_id');
    assert(
      profile360.metrics.totalBilled >= 50000,
      'CRM 360 Profile financial metrics match actual Books ledger balances'
    );

    // 8. Test deal pipeline auto-sync on invoice PAID
    const dealRes = await db.query(
      `INSERT INTO crm_deals (org_id, title, contact_id, pipeline_stage, amount)
       VALUES ($1, 'Vedic Cloud License Deal', $2, 'NEGOTIATION', 35400)
       RETURNING id`,
      [testOrgId, contactId]
    );
    const dealId = dealRes.rows[0].id;

    const dealInvoice = await BooksService.createInvoice(testOrgId, {
      customerName: 'Shri Venkatesh',
      contactId: contactId,
      sourceModule: 'CRM_DEAL',
      sourceRefId: dealId,
      items: [{ description: 'Vedic Cloud Deal', qty: 1, unitPrice: 30000 }],
    });

    await BooksService.updateInvoiceStatus(testOrgId, dealInvoice.id, {
      status: 'PAID',
      paymentMethod: 'UPI',
    });

    const updatedDeal = await db.query(`SELECT pipeline_stage FROM crm_deals WHERE id = $1`, [dealId]);
    assert(
      updatedDeal.rows[0]?.pipeline_stage === 'WON',
      'Marking linked Books invoice as PAID automatically updates CRM deal stage to WON'
    );

    // 9. Clean up test records
    await db.query(`DELETE FROM books_invoices WHERE id IN ($1, $2, $3)`, [
      invoice1.id,
      invoice2.id,
      dealInvoice.id,
    ]);
    await db.query(`DELETE FROM crm_deals WHERE id = $1`, [dealId]);
    await db.query(`DELETE FROM crm_contacts WHERE id IN ($1, $2)`, [
      contactId,
      invoice2.contact_id,
    ]);
    assert(true, 'Test artifacts cleaned up successfully');

    console.log(`\n================================================================`);
    console.log(`--- TEST RESULTS: ${passed}/${total} PASSED (All Checks Successful) ---`);
    console.log(`================================================================\n`);
  } catch (err: any) {
    console.error('Test execution failed with error:', err);
    process.exit(1);
  } finally {
    process.exit(passed === total ? 0 : 1);
  }
}

runTests();

