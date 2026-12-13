/**
 * NASVEN VartaLekh server-side HTML sanitization (audit P0-2).
 *
 * Article HTML is sanitized at WRITE time (create/update/integration/AI-save
 * all funnel through VartalekhService.createPost/updatePost), so stored
 * content is safe for every consumer — not just the web frontend's
 * render-side DOMPurify (which remains as a second layer for legacy rows).
 * Plain-text fields (excerpt, bio, comments) strip all tags.
 */

import sanitizeHtml from 'sanitize-html';

const POST_OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [
    'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'ul', 'ol', 'li',
    'a', 'img', 'strong', 'b', 'em', 'i', 'u', 's', 'code', 'pre',
    'table', 'thead', 'tbody', 'tr', 'td', 'th', 'br', 'hr', 'span', 'div',
  ],
  allowedAttributes: {
    a: ['href', 'title', 'rel'],
    img: ['src', 'alt', 'title', 'width', 'height'],
    td: ['colspan', 'rowspan'],
    th: ['colspan', 'rowspan'],
    '*': ['class'],
  },
  allowedSchemes: ['http', 'https', 'mailto'],
  allowProtocolRelative: false,
  transformTags: {
    a: (tagName, attribs) => ({
      tagName,
      attribs: { ...attribs, rel: 'noopener noreferrer' },
    }),
  },
};

/** Sanitize article HTML for storage. Non-strings become empty text. */
export function sanitizePostContent(value: unknown): string {
  if (typeof value !== 'string') return '';
  return sanitizeHtml(value, POST_OPTIONS);
}

/** Strip every tag (excerpts, bios, comment bodies are plain text). */
export function sanitizePlainText(value: unknown): string {
  if (typeof value !== 'string') return '';
  return sanitizeHtml(value, { allowedTags: [], allowedAttributes: {} }).trim();
}
