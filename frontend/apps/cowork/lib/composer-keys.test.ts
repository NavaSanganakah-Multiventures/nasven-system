// NASVEN Cowork — composer Enter/IME (M10g) regression tests: शुद्ध TS, कोई DOM नहीं।
// Run: npx tsx lib/composer-keys.test.ts  (frontend/apps/cowork से)
import { shouldSendOnEnter } from './composer-keys';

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

console.log('\nसभी composer-keys टेस्ट पास हुए।');
