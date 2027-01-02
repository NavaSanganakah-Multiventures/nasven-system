/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * QuickML OAuth access-token cache. The refresh token is exchanged at
 * accounts.zoho.in only. The access token is cached for 55 minutes (Zoho issues
 * 60) and concurrent callers share one in-flight refresh. Tokens and bodies are
 * never logged; errors are generic.
 */

import { readBodyBytesLimited } from './quickml.http';
import { QUICKML_ACCOUNTS_HOST, QUICKML_TOKEN_URL, type QuickMlConfig } from './quickml.config';

const TOKEN_TTL_MS = 55 * 60 * 1000;
const TOKEN_TIMEOUT_MS = 10_000;
const MAX_BODY_BYTES = 16 * 1024;
const TOKEN_ALPHABET = /^[A-Za-z0-9._~+/-]+=*$/;

export class QuickMlTokenCache {
  private token: { value: string; expiresAt: number } | null = null;
  private inflight: Promise<string> | null = null;

  constructor(private readonly now: () => number = Date.now) {}

  public invalidate(): void {
    this.token = null;
  }

  public async getToken(config: QuickMlConfig): Promise<string> {
    if (this.token && this.token.expiresAt > this.now()) return this.token.value;
    if (!this.inflight) {
      this.inflight = this.refresh(config).finally(() => {
        this.inflight = null;
      });
    }
    return this.inflight;
  }

  private async refresh(config: QuickMlConfig): Promise<string> {
    const url = new URL(QUICKML_TOKEN_URL);
    if (url.protocol !== 'https:' || url.hostname !== QUICKML_ACCOUNTS_HOST) {
      throw new Error('QuickML token endpoint not allowed');
    }
    const body = new URLSearchParams({
      grant_type: 'refresh_token',
      client_id: config.clientId,
      client_secret: config.clientSecret,
      refresh_token: config.refreshToken,
    });
    let res: Response;
    try {
      res = await globalThis.fetch(url.toString(), {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(TOKEN_TIMEOUT_MS),
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
      });
    } catch {
      throw new Error('QuickML token request failed');
    }
    if (!res.ok) {
      await res.body?.cancel().catch(() => undefined);
      throw new Error('QuickML token request rejected');
    }
    const text = await readBodyBytesLimited(res, MAX_BODY_BYTES);
    if (text === null) throw new Error('QuickML token request rejected');
    let parsed: { access_token?: unknown };
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new Error('QuickML token response malformed');
    }
    const value = parsed.access_token;
    if (typeof value !== 'string' || value.length > 4096 || !TOKEN_ALPHABET.test(value)) {
      throw new Error('QuickML token response malformed');
    }
    this.token = { value, expiresAt: this.now() + TOKEN_TTL_MS };
    return value;
  }
}
