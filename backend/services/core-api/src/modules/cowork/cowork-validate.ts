/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Chat content validation — plain text or content blocks (text/image),
 * matching what the LangGraph UI sends. Image data is base64, capped so
 * the whole request stays under the global 10MB body limit.
 */

import { CoworkError } from './cowork.types';
import type { ChatContent } from './cowork-langgraph';

const IMAGE_MIMES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

/** Sniff the real image kind from the first decoded bytes (magic bytes). */
export function sniffImageKind(dataB64: string): string | null {
  const buf = Buffer.from(dataB64, 'base64');
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (
    buf.length >= 4 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  ) {
    return 'image/png';
  }
  if (buf.length >= 4 && buf.toString('ascii', 0, 4) === 'GIF8') return 'image/gif';
  if (
    buf.length >= 12 &&
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

export function validateContent(raw: unknown): { content: ChatContent; firstText?: string } {
  if (typeof raw === 'string') {
    const text = raw.trim();
    if (!text) throw new CoworkError(400, 'INVALID_INPUT', 'संदेश खाली है');
    if (text.length > 8000) {
      throw new CoworkError(400, 'INVALID_INPUT', 'संदेश बहुत लंबा है (अधिकतम 8000 अक्षर)');
    }
    return { content: text, firstText: text };
  }
  if (Array.isArray(raw) && raw.length >= 1 && raw.length <= 4) {
    let firstText: string | undefined;
    let hasUsable = false;
    const blocks: Array<Record<string, unknown>> = [];
    for (const block of raw) {
      if (!block || typeof block !== 'object') {
        throw new CoworkError(400, 'INVALID_INPUT', 'संदेश खंड अमान्य है');
      }
      const b = block as Record<string, unknown>;
      if (b.type === 'text') {
        if (typeof b.text !== 'string' || !b.text.trim() || b.text.length > 8000) {
          throw new CoworkError(400, 'INVALID_INPUT', 'पाठ खंड अमान्य है');
        }
        if (!firstText) firstText = b.text.trim();
        hasUsable = true;
        blocks.push({ type: 'text', text: b.text });
      } else if (b.type === 'image') {
        const mime = typeof b.mimeType === 'string' ? b.mimeType : '';
        const rawData = typeof b.data === 'string' ? b.data : '';
        const data = rawData.replace(/\s+/g, '');
        if (
          !IMAGE_MIMES.includes(mime) ||
          !data ||
          data.length > 9_000_000 ||
          !/^[A-Za-z0-9+/=\s]+$/.test(data) ||
          sniffImageKind(data) !== mime
        ) {
          throw new CoworkError(400, 'INVALID_INPUT', 'छवि खंड अमान्य है (jpeg/png/webp/gif, base64)');
        }
        hasUsable = true;
        blocks.push({ type: 'image', mimeType: mime, data });
      } else {
        throw new CoworkError(400, 'INVALID_INPUT', 'संदेश खंड का प्रकार समर्थित नहीं है');
      }
    }
    if (!hasUsable) throw new CoworkError(400, 'INVALID_INPUT', 'संदेश खाली है');
    return { content: blocks, firstText };
  }
  throw new CoworkError(400, 'INVALID_INPUT', 'संदेश पाठ या खंड-तालिका होनी चाहिए');
}
