/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Conversation-switch guards for the Cowork workspace.
 *
 * Three failure modes guarded here:
 * - H4: streaming reply landing in a different conversation after a switch.
 * - M10(b): a slow earlier openConversation response overwriting a newer
 *   selection (request sequencing).
 * - M10(c): draft/mention/image state leaking across conversations.
 */

/** Monotonic sequence for openConversation: only the latest may apply. */
export interface OpenSequencer {
  next(): number;
  isCurrent(sequence: number): boolean;
}

export function createOpenSequencer(): OpenSequencer {
  let latest = 0;
  return {
    next(): number {
      latest += 1;
      return latest;
    },
    isCurrent(sequence: number): boolean {
      return sequence === latest;
    },
  };
}

/** While a send is in flight, switching conversations is blocked with a
 *  visible notice instead of silently corrupting the live view. */
export function switchBlockedNotice(sending: boolean, creating = false): string | null {
  if (creating) return 'वार्तालाप बन रहा है — कृपया प्रतीक्षा करें।';
  return sending
    ? 'उत्तर आ रहा है — कृपया पूरा होने तक इसी वार्तालाप में रहिए।'
    : null;
}

/** Recheck the live locks after the conversation detail request resolves. */
export function canApplyConversationOpen(latest: boolean, sending: boolean, creating: boolean): boolean {
  return latest && !sending && !creating;
}

/** True when async UI updates belong to the conversation currently shown. */
export function isCurrentConversation(
  targetId: string | null | undefined,
  currentId: string | null | undefined
): boolean {
  return Boolean(targetId) && targetId === currentId;
}

/** Reopening the same chat must preserve its in-progress composer. */
export function shouldRestoreChatComposer(currentId: string | null, nextId: string): boolean {
  return currentId !== nextId;
}

/** Home drafts belong to a new send, not the currently displayed chat. */
export function canApplyPickedImage(source: 'home' | 'chat', selectedId: string | null, currentId: string | null): boolean {
  return source === 'home' || selectedId === currentId;
}
