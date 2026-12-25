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
}

export function shouldSendOnEnter(event: ComposerKeyEvent): boolean {
  return event.key === 'Enter' && !event.shiftKey && !event.isComposing;
}
