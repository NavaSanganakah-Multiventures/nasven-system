/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Magic-byte MIME sniffing for uploads (extracted from storage.controller.ts).
 * The client-declared upload type is never trusted for storage or serving
 * (audit 2026-12-13); unknown types become application/octet-stream, which
 * the controller serves as attachment.
 */
const SAFE_INLINE_MIMES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'audio/mpeg',
  'video/mp4',
]);

export function contentDispositionFor(mimeType: string, fileName: string): string {
  const mode = SAFE_INLINE_MIMES.has(String(mimeType || '').toLowerCase()) ? 'inline' : 'attachment';
  return `${mode}; filename="${encodeURIComponent(fileName)}"`;
}

export function sniffMimeType(buf: Buffer): string {
  const has = (offset: number, ...bytes: number[]) => bytes.every((b, i) => buf[offset + i] === b);
  if (buf.length >= 8 && has(0, 0x89, 0x50, 0x4e, 0x47)) return 'image/png';
  if (buf.length >= 3 && has(0, 0xff, 0xd8, 0xff)) return 'image/jpeg';
  if (buf.length >= 6 && /^GIF8[79]a$/.test(buf.toString('ascii', 0, 6))) return 'image/gif';
  if (buf.length >= 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  if (buf.length >= 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WAVE') return 'audio/wav';
  if (buf.length >= 5 && buf.toString('ascii', 0, 5) === '%PDF-') return 'application/pdf';
  if (buf.length >= 8 && buf.toString('ascii', 4, 8) === 'ftyp') return 'video/mp4';
  if (buf.length >= 3 && buf.toString('ascii', 0, 3) === 'ID3') return 'audio/mpeg';
  if (buf.length >= 2 && buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0) return 'audio/mpeg';
  return 'application/octet-stream';
}
