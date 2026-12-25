// NASVEN Cowork — conversation-switch (H4/M10b) regression tests: शुद्ध TS, कोई DOM नहीं।
// Run: npx tsx lib/conversation-open.test.ts  (frontend/apps/cowork से)
import {
  canApplyConversationOpen,
  canApplyPickedImage,
  shouldRestoreChatComposer,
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
assert(switchBlockedNotice(false, true) !== null, 'pending creation blocks external switch');
assert(!canApplyConversationOpen(true, true, false), 'send started during open blocks stale result');
assert(!canApplyConversationOpen(true, false, true), 'creation started during open blocks stale result');
assert(!canApplyConversationOpen(false, false, false), 'outdated open cannot apply');
assert(canApplyConversationOpen(true, false, false), 'latest unlocked open applies');
const pendingOpen = sequencer.next();
sequencer.next(); // creation invalidates the open request
assert(!sequencer.isCurrent(pendingOpen), 'creation invalidates pending open sequence');

// 3. conv-binding: reply केवल उसी conversation में apply होता है जिसमें send हुआ
assert(isCurrentConversation('conv-1', 'conv-1'), 'same conversation पर apply अनुमति है');
assert(!isCurrentConversation('conv-1', 'conv-2'), 'दूसरी conversation खुली हो तो apply नहीं');
assert(!isCurrentConversation('conv-1', null), 'कोई conversation खुली न हो तो apply नहीं');
assert(!isCurrentConversation(null, 'conv-1'), 'target ही न हो तो apply नहीं');

assert(!shouldRestoreChatComposer('A', 'A'), 'reopening same conversation preserves current draft');
assert(shouldRestoreChatComposer('A', 'B'), 'switch restores only target conversation draft');
assert(canApplyPickedImage('home', 'A', 'B'), 'home image independent of open chat');
assert(!canApplyPickedImage('chat', 'A', 'B'), 'late chat image cannot enter new conversation');
assert(canApplyPickedImage('chat', 'A', 'A'), 'image read in same conversation may apply');
const beforeSend = sequencer.next();
sequencer.next(); // send invalidates the pending open even if the send later ends
assert(!sequencer.isCurrent(beforeSend), 'send invalidates pending open before locks release');

console.log('\nसभी conversation-open टेस्ट पास हुए।');
