// NASVEN Cowork — composer Enter/IME (M10g) regression tests: शुद्ध TS, कोई DOM नहीं।
// Run: npx tsx lib/composer-keys.test.ts  (frontend/apps/cowork से)
import { createComposerImeGuard, shouldSendOnEnter } from './composer-keys';

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`FAIL: ${message}`);
  }
  console.log(`[PASS] ${message}`);
}

assert(shouldSendOnEnter({ key: 'Enter', shiftKey: false, isComposing: false }), 'साधारण Enter भेजता है');
assert(!shouldSendOnEnter({ key: 'Enter', shiftKey: true, isComposing: false }), 'Shift+Enter नई पंक्ति है, send नहीं');
assert(!shouldSendOnEnter({ key: 'Enter', shiftKey: false, isComposing: true }), 'IME composition के दौरान Enter अक्षर-confirm है, send नहीं (M10g)');
assert(!shouldSendOnEnter({ key: 'a', shiftKey: false, isComposing: false }), 'अन्य कुंजियाँ send नहीं करतीं');

assert(!shouldSendOnEnter({ key: 'Enter', shiftKey: false, isComposing: false, keyCode: 229 }), 'legacy 229 confirming key does not send');
const enter = { key: 'Enter', shiftKey: false, isComposing: false };
const ime = createComposerImeGuard();
ime.start();
assert(ime.blocks(enter, 100), 'compositionstart flag blocks Enter without native flag');
ime.end(101);
assert(ime.blocks(enter, 102), 'confirming Enter after compositionend is blocked');
assert(!ime.blocks(enter, 103), 'subsequent deliberate Enter is not blocked');
ime.start();
ime.end(200);
assert(!ime.blocks(enter, 300), 'Enter after composition settle can send');
assert(ime.blocks({ ...enter, key: 'Process' }, 301), 'Process key does not trigger composer or mentions');
ime.start();
ime.end(310);
assert(ime.blocks({ ...enter, key: 'Process', keyCode: 229 }, 311), 'intervening IME process event is blocked');
assert(ime.blocks(enter, 312), 'confirming Enter still blocked after an intervening Process event');
assert(!ime.blocks(enter, 313), 'next deliberate Enter after confirmation sends');
ime.start();
ime.end(320);
assert(ime.blocks({ ...enter, keyCode: 229 }, 321), 'IME-marked Enter consumes confirmation');
assert(!ime.blocks(enter, 322), 'after IME-marked Enter, deliberate Enter sends');
ime.start();
ime.reset();
assert(!ime.blocks(enter, 400), 'blur resets active guard');
console.log('\nसभी composer-keys टेस्ट पास हुए।');
