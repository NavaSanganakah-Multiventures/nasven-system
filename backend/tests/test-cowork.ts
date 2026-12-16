/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cowork workspace smoke test (no network, no database):
 * 1. /api/v1/cowork/* is mounted and rejects anonymous calls (single login).
 * 2. graphForSkills maps skill-carrying agents to skill_agent.
 * 3. extractReplyText reads string and block-form AI messages.
 * 4. validateContent accepts text and image blocks, rejects junk.
 */

import { app } from '../services/core-api/src/index';
import {
  extractReplyText,
  graphForSkills,
  VALID_GRAPHS,
} from '../services/core-api/src/modules/cowork/cowork.service';
import { validateContent } from '../services/core-api/src/modules/cowork/cowork.controller';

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

async function run() {
// 1. Routes mounted + auth required
const statusRes = await app.request('/api/v1/cowork/status');
assert(statusRes.status === 401, 'cowork status requires login', `got ${statusRes.status}`);

const agentsRes = await app.request('/api/v1/cowork/agents');
assert(agentsRes.status === 401, 'cowork agents requires login', `got ${agentsRes.status}`);

const postRes = await app.request('/api/v1/cowork/conversations', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({}),
});
assert(postRes.status === 401, 'cowork create conversation requires login', `got ${postRes.status}`);

// 2. Graph routing rule
assert(graphForSkills([]) === 'chat_agent', 'no skills -> chat_agent');
assert(graphForSkills(['skill-1']) === 'skill_agent', 'skills -> skill_agent');
assert(VALID_GRAPHS.includes('skill_agent'), 'skill_agent is a valid graph');

// 3. Reply extraction
assert(
  extractReplyText([{ type: 'human', content: 'hi' }, { type: 'ai', content: 'नमस्ते' }]) === 'नमस्ते',
  'extractReplyText string form'
);
assert(
  extractReplyText([{ type: 'ai', content: [{ type: 'text', text: 'a' }, { type: 'text', text: 'b' }] }]) === 'ab',
  'extractReplyText block form'
);
assert(extractReplyText([]) === '', 'extractReplyText empty');

// 4. Content validation
assert(validateContent('  hello  ').firstText === 'hello', 'validateContent trims text');
const withImage = validateContent([
  { type: 'text', text: 'yeh dekho' },
  { type: 'image', mimeType: 'image/jpeg', data: '/9j/abc=' },
]);
assert(Array.isArray(withImage.content) && withImage.content.length === 2, 'validateContent accepts image blocks');

let rejected = false;
try {
  validateContent([{ type: 'image', mimeType: 'application/pdf', data: 'x' }]);
} catch {
  rejected = true;
}
assert(rejected, 'validateContent rejects non-image mime');

let rejectedEmpty = false;
try {
  validateContent('   ');
} catch {
  rejectedEmpty = true;
}
assert(rejectedEmpty, 'validateContent rejects empty text');

console.log(`\nCowork smoke: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
