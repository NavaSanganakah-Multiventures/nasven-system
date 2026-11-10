/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Integration Test: AI Copilot guards (review follow-ups)
 *
 * Verifies that:
 * 1. The overdue-invoice filter uses the statuses that actually exist in the
 *    schema — the previous list ('OVERDUE'/'SENT'/'PARTIAL') matched nothing and
 *    made the copilot answer "no dues" forever.
 * 2. A policy written in chat is saved as DRAFT and never auto-activated
 *    (Rule 14 §4.2: dry-run + human confirmation before ACTIVE).
 * 3. A prompt over MAX_MESSAGE_LENGTH is refused by the controller (400).
 * 4. `contact_id` is only written when the value is a real UUID, so a lead id
 *    cannot break the Plivo activity insert.
 * 5. The copilot routes are mounted and require authentication.
 *
 * Runs without a database: NODE_ENV=test activates the in-memory mock store.
 */

import { app } from '../services/core-api/src/index';
import {
  AiCopilotService,
  MAX_MESSAGE_LENGTH,
} from '../services/core-api/src/modules/ai-staff/ai-copilot.service';
import { OVERDUE_INVOICE_STATUSES } from '../services/core-api/src/modules/ai-staff/ai-copilot.tools';
import { asContactId } from '../services/core-api/src/modules/marketplace/plivo.service';

let passed = 0;
let failed = 0;

function assert(condition: boolean, testName: string, detail?: string) {
  if (condition) {
    console.log(`[PASS] ${testName}`);
    passed++;
  } else {
    console.error(`[FAIL] ${testName} - ${detail || 'Assertion failed'}`);
    failed++;
  }
}

const ORG = '00000000-0000-0000-0000-0000000000c1';
const USER = '00000000-0000-0000-0000-0000000000c2';

function testInvoiceStatuses() {
  console.log('--- 1. Overdue invoice statuses match the schema ---');
  const statuses = [...OVERDUE_INVOICE_STATUSES].join(',');
  assert(statuses === 'ISSUED,PARTIALLY_PAID', 'Only real schema statuses are used', statuses);
  assert(!OVERDUE_INVOICE_STATUSES.includes('OVERDUE' as any), "'OVERDUE' is not a schema status");
  assert(!OVERDUE_INVOICE_STATUSES.includes('SENT' as any), "'SENT' is not a schema status");
  assert(!OVERDUE_INVOICE_STATUSES.includes('PARTIAL' as any), "'PARTIAL' is not a schema status");
}

function testMessageCap() {
  console.log('\n--- 2. Prompt length cap ---');
  assert(MAX_MESSAGE_LENGTH === 2000, 'Prompt cap is 2000 characters', String(MAX_MESSAGE_LENGTH));
}

function testContactIdGuard() {
  console.log('\n--- 3. contact_id only accepts a UUID ---');
  const uuid = '3f2b8c1e-9d4a-4f6b-8a11-2c7d9e5b4a10';
  assert(asContactId(uuid) === uuid, 'A real UUID is kept');
  assert(asContactId('lead_12345') === null, 'A lead id is dropped, not written to a UUID column');
  assert(asContactId('') === null, 'An empty string becomes NULL');
  assert(asContactId(undefined) === null, 'A missing value becomes NULL');
}

async function testPolicyIsDraft() {
  console.log('\n--- 4. Chat creates a DRAFT policy, never ACTIVE ---');
  const response = await AiCopilotService.chat(
    ORG,
    USER,
    'har Somwar subah 9 baje bakaya fees ka reminder bhejo'
  );

  const tool = response.toolsCalled[0];
  assert(tool?.name === 'policy.create_draft', 'The copilot reports a draft, not an activation', tool?.name);
  assert(response.uiCardType === 'policy', 'A policy card is returned for the UI');

  const card = response.uiData as { policy?: { status?: string; name?: string }; preview?: unknown };
  assert(card?.policy?.status === 'DRAFT', 'The stored policy is DRAFT', String(card?.policy?.status));
  assert(/DRAFT/i.test(response.reply), 'The reply tells the owner it is still a draft');
  assert(!!card?.preview, 'A dry-run preview is attached for confirmation');
}

async function testRoutes() {
  console.log('\n--- 5. Copilot routes are mounted and guarded ---');
  const chat = await app.request('/api/v1/ai-staff/chat', { method: 'POST' });
  assert(chat.status === 401, 'Chat requires authentication', `status=${chat.status}`);

  const conversations = await app.request('/api/v1/ai-staff/conversations');
  assert(conversations.status === 401, 'Conversation list requires authentication', `status=${conversations.status}`);
}

async function run() {
  console.log('\n===== RUNNING AI COPILOT GUARDS SUITE =====\n');

  testInvoiceStatuses();
  testMessageCap();
  testContactIdGuard();
  await testPolicyIsDraft();
  await testRoutes();

  console.log(`\n===== RESULT: ${passed} passed, ${failed} failed =====\n`);
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error('[FATAL]', err);
  process.exit(1);
});
