// NASVEN Cowork — conversation-switch (H4/M10b) regression tests: शुद्ध TS, कोई DOM नहीं।
// Run: npx tsx lib/conversation-open.test.ts  (frontend/apps/cowork से)
import {
  createOpenSequencer,
  isCurrentConversation,
  switchBlockedNotice,
} from './conversation-open';

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`FAIL: ${message}`);
  }
  console.log(`[PASS] ${message}`);
}

// 1. M10(b): धीमा पुराना open response नए selection को overwrite नहीं करता
const sequencer = createOpenSequencer();
const seqA = sequencer.next();
const seqB = sequencer.next();
assert(!sequencer.isCurrent(seqA), 'पुराना (A) open sequence stale है — apply नहीं होगा');
assert(sequencer.isCurrent(seqB), 'नवीनतम (B) open sequence ही current है');

// 2. H4: sending के दौरान switch blocked; अन्यथा अनुमति
assert(switchBlockedNotice(true) !== null, 'sending=true पर switch notice मिलता है');
assert(switchBlockedNotice(false) === null, 'sending=false पर switch अनुमति है');

// 3. conv-binding: reply केवल उसी conversation में apply होता है जिसमें send हुआ
assert(isCurrentConversation('conv-1', 'conv-1'), 'same conversation पर apply अनुमति है');
assert(!isCurrentConversation('conv-1', 'conv-2'), 'दूसरी conversation खुली हो तो apply नहीं');
assert(!isCurrentConversation('conv-1', null), 'कोई conversation खुली न हो तो apply नहीं');
assert(!isCurrentConversation(null, 'conv-1'), 'target ही न हो तो apply नहीं');

console.log('\nसभी conversation-open टेस्ट पास हुए।');
