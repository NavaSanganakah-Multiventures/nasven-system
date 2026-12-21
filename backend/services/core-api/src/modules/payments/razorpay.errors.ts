/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Razorpay gateway error type — split from razorpay.client.ts (Rule 12).
 *
 * A gateway failure without its reason is undiagnosable: every refusal used
 * to read only "request failed with status 400". Razorpay returns the cause
 * as plain text under `error.description` and it never contains credentials,
 * so it is safe to surface to API clients and logs.
 */

/** The gateway's own reason when the response carried one, else null. */
export function razorpayErrorDescription(body: unknown): string | null {
  if (!body || typeof body !== 'object') return null;
  const candidate = body as {
    error?: { description?: unknown; message?: unknown };
    message?: unknown;
  };
  const raw = candidate.error?.description ?? candidate.error?.message ?? candidate.message;
  if (typeof raw !== 'string' || !raw.trim()) return null;
  return raw.replace(/\s+/g, ' ').trim().slice(0, 200);
}

export class RazorpayError extends Error {
  public readonly status: number;
  public readonly body: unknown;
  /** Gateway-provided reason when the response carried one, else null. */
  public readonly description: string | null;

  constructor(status: number, body: unknown) {
    const reason = razorpayErrorDescription(body);
    super(`Razorpay request failed with status ${status}${reason ? `: ${reason}` : ''}`);
    this.name = 'RazorpayError';
    this.status = status;
    this.body = body;
    this.description = reason;
  }
}
