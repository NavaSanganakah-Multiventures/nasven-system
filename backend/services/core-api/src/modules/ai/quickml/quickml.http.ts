/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Shared bounded body reader for every QuickML network read. The limit is in
 * bytes on the wire, counted while streaming, so an oversized body is never
 * buffered whole. Fail-closed: anything unreadable or too large is null.
 */

/** Reads the body up to maxBytes; null when it is larger, missing or unreadable. */
export async function readBodyBytesLimited(res: Response, maxBytes: number): Promise<string | null> {
  const body = res.body;
  if (!body) return null;
  const declared = res.headers.get('content-length');
  if (declared !== null) {
    const length = Number(declared);
    if (!Number.isFinite(length) || length < 0 || length > maxBytes) {
      await body.cancel().catch(() => undefined);
      return null;
    }
  }
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined);
        return null;
      }
      chunks.push(value);
    }
  } catch {
    await reader.cancel().catch(() => undefined);
    return null;
  }
  return Buffer.concat(chunks).toString('utf8');
}
