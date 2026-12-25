/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Composer keyboard rules for the Cowork workspace.
 *
 * Enter sends the message — EXCEPT while an IME composition is in
 * progress: with Hindi (Devanagari) input methods, Enter confirms the
 * composed character, and treating that confirm as "send" shipped
 * half-typed messages to the assistant (M10g).
 */

export interface ComposerKeyEvent {
  key: string;
  shiftKey: boolean;
  isComposing: boolean;
  keyCode?: number;
}

export function shouldSendOnEnter(event: ComposerKeyEvent): boolean {
  return event.key === 'Enter' && !event.shiftKey && !isImeKey(event);
}


function isImeKey(event: ComposerKeyEvent): boolean {
  return event.isComposing || event.keyCode === 229 || event.key === 'Process';
}

/** The confirming Enter can arrive just after compositionend in some IMEs.
 * Suppress at most one immediate Enter, not the user's next deliberate send. */
export function createComposerImeGuard() {
  let active = false;
  let endedAt: number | null = null;
  const reset = () => { active = false; endedAt = null; };
  return {
    start() { active = true; endedAt = null; },
    end(now: number) { active = false; endedAt = now; },
    reset,
    blocks(event: ComposerKeyEvent, now: number): boolean {
      if (active || isImeKey(event)) {
        // An intervening Process/229 key can precede the actual confirming Enter.
        // Only a confirmed Enter consumes the one-shot post-composition guard.
        if (!active && event.key === 'Enter') endedAt = null;
        return true;
      }
      const justEnded = endedAt !== null && now >= endedAt && now - endedAt <= 50;
      endedAt = null;
      return event.key === 'Enter' && justEnded;
    },
  };
}
