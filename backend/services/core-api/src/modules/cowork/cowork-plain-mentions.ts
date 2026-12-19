/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Plain-text connector mentions: when a user simply types "@github" (or
 * "@zoho books") in the composer without picking the @ chip, the token is
 * still honoured as a live connector mention for that message. Structured
 * picker mentions always win; an "@" inside an email-like token (word
 * character before it) never triggers.
 */

import type { ChatMention } from './cowork.types';

const PLAIN_CONNECTOR_TOKENS: Array<[RegExp, string]> = [
  [/(?<![A-Za-z0-9._%+-])@zoho[-_\s]+books?\b/i, 'zoho_books'],
  [/(?<![A-Za-z0-9._%+-])@zoho[-_\s]+mail\b/i, 'zoho_mail'],
  [/(?<![A-Za-z0-9._%+-])@zoho[-_\s]+projects?\b/i, 'zoho_projects'],
  [/(?<![A-Za-z0-9._%+-])@github\b/i, 'github'],
  [/(?<![A-Za-z0-9._%+-])@gmail\b/i, 'gmail'],
  [/(?<![A-Za-z0-9._%+-])@(?:google[-_\s]+drive|drive|gdrive)\b/i, 'google_drive'],
  [/(?<![A-Za-z0-9._%+-])@slack\b/i, 'slack'],
  [/(?<![A-Za-z0-9._%+-])@notion\b/i, 'notion'],
];

export function detectPlainTextMentions(text: string): ChatMention[] {
  const found: ChatMention[] = [];
  const seen = new Set<string>();
  for (const [pattern, provider] of PLAIN_CONNECTOR_TOKENS) {
    if (seen.has(provider)) continue;
    if (pattern.test(text)) {
      seen.add(provider);
      found.push({ type: 'connector', provider });
    }
  }
  return found;
}

/** Structured picker mentions first; plain-text tokens fill the gaps. */
export function withPlainTextMentions(
  mentions: ChatMention[] | undefined,
  text: string
): ChatMention[] {
  const base = mentions ?? [];
  const existing = new Set(
    base.filter((m) => m.type === 'connector').map((m) => m.provider)
  );
  const room = Math.max(0, 5 - base.length);
  const added = detectPlainTextMentions(text)
    .filter((m) => !existing.has(m.provider))
    .slice(0, room);
  return [...base, ...added];
}
