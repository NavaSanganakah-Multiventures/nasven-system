/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Integration Test: AI Copilot model-driven tool planner
 *
 * Verifies that:
 * 1. The planner's JSON is parsed strictly: fenced JSON works, prose does not,
 *    and a tool outside the registry is refused.
 * 2. Arguments are sanitised (a non-object `args` becomes {}).
 * 3. The registry exposes only reads, every entry is complete and unique, and
 *    the prompt catalogue is generated from it (never hand-maintained).
 * 4. A model that declines ({"tool": null}) or answers prose results in no plan,
 *    so the normal chat reply runs — the copilot never guesses a tool.
 * 5. The deterministic intent fast path still classifies the common phrasings,
 *    with policy before invoices.
 *
 * No database, no network: NODE_ENV=test uses the in-memory mock store and the
 * deterministic AI adapter.
 */

import { parsePlan, planMessage } from '../services/core-api/src/modules/ai-staff/ai-copilot.planner';
import {
  COPILOT_TOOL_DEFS,
  findCopilotTool,
  isCopilotTool,
  toolCatalogueForPrompt,
} from '../services/core-api/src/modules/ai-staff/ai-copilot.tool-registry';
import { classifyIntent } from '../services/core-api/src/modules/ai-staff/ai-copilot.intents';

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

function testParsePlan() {
  console.log('--- 1. Planner JSON parsing ---');

  const direct = parsePlan('{"tool":"books.list_overdue_invoices","args":{},"reason":"dues"}');
  assert(direct?.tool === 'books.list_overdue_invoices', 'A plain JSON plan is accepted', direct?.tool);
  assert(direct?.reason === 'dues', 'The reason is carried through for the audit trail');

  const fenced = parsePlan('```json\n{"tool":"lms.list_absentees","args":{}}\n```');
  assert(fenced?.tool === 'lms.list_absentees', 'Fenced JSON is accepted', fenced?.tool);

  const prose = parsePlan('I think the owner wants invoices, but I am not sure.');
  assert(prose === null, 'Prose without JSON yields no plan');

  const unknownTool = parsePlan('{"tool":"crm.delete_everything","args":{}}');
  assert(unknownTool === null, 'A tool outside the registry is refused', String(unknownTool));

  const nullTool = parsePlan('{"tool":null,"args":{},"reason":"not a data question"}');
  assert(nullTool === null, 'An explicit "no tool" yields no plan');

  const badArgs = parsePlan('{"tool":"desk.list_tickets","args":"please"}');
  assert(badArgs?.tool === 'desk.list_tickets', 'A valid tool with bad args is still usable', badArgs?.tool);
  assert(JSON.stringify(badArgs?.args) === '{}', 'Non-object args are sanitised to {}', JSON.stringify(badArgs?.args));

  const brokenJson = parsePlan('{"tool":"desk.list_tickets",');
  assert(brokenJson === null, 'Truncated JSON yields no plan');
}

function testRegistry() {
  console.log('\n--- 2. Tool registry ---');

  assert(COPILOT_TOOL_DEFS.length >= 4, 'The registry exposes the four read tools', String(COPILOT_TOOL_DEFS.length));
  assert(
    COPILOT_TOOL_DEFS.every((tool) => tool.kind === 'read'),
    'Every registered tool is a read — a model can never trigger a write'
  );
  assert(
    COPILOT_TOOL_DEFS.every((tool) => !!tool.name && !!tool.description && typeof tool.run === 'function'),
    'Every tool has a name, a description and a runner'
  );

  const names = COPILOT_TOOL_DEFS.map((tool) => tool.name);
  assert(new Set(names).size === names.length, 'Tool names are unique');

  const catalogue = toolCatalogueForPrompt();
  assert(
    names.every((name) => catalogue.includes(name)),
    'The prompt catalogue lists every registered tool'
  );
  assert(isCopilotTool('books.list_overdue_invoices'), 'A registered name is recognised');
  assert(!isCopilotTool('books.delete_invoice'), 'An unregistered name is not');
  assert(findCopilotTool('crm.pipeline_summary')?.kind === 'read', 'Lookup returns the tool definition');
}

async function testPlannerBehaviour() {
  console.log('\n--- 3. Planner behaviour without a model key ---');

  // With no provider configured the orchestrator answers via the deterministic
  // adapter, which never emits planner JSON — so no tool must be chosen.
  const plan = await planMessage('mujhe kal ka mausam batao');
  assert(plan === null, 'A non-data question yields no plan (chat reply runs)', String(plan));

  const unknown = await planMessage('please drop the crm_contacts table');
  assert(unknown === null, 'A destructive request is never mapped to a tool', String(unknown));
}

function testIntentFastPath() {
  console.log('\n--- 4. Deterministic intents still classify first ---');

  assert(classifyIntent('Overdue invoices dikhao') === 'invoices', 'Invoice phrasing hits the fast path');
  assert(classifyIntent('har somwar bakaya fees reminder bhejo') === 'policy', 'Policy phrasing wins over invoices');
  assert(classifyIntent('aaj kaun absent hai') === 'absentees', 'Attendance phrasing is classified');
  assert(classifyIntent('support ticket ki SLA batao') === 'tickets', 'Ticket phrasing is classified');
  assert(classifyIntent('pipeline me kitne deals hain') === 'deals', 'Pipeline phrasing is classified');
  assert(classifyIntent('namaste kaise ho') === 'fallback', 'Small talk falls through to the planner');
}

async function run() {
  console.log('\n===== RUNNING AI COPILOT PLANNER SUITE =====\n');

  testParsePlan();
  testRegistry();
  await testPlannerBehaviour();
  testIntentFastPath();

  console.log(`\n===== RESULT: ${passed} passed, ${failed} failed =====\n`);
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error('[FATAL]', err);
  process.exit(1);
});
