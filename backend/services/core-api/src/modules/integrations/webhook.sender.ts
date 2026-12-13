/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Webhook Sender — single-attempt transport with HMAC signing
 *
 * Keeps the transport concern (HTTP, timeout, signature, retryability
 * classification) separate from the delivery orchestration in
 * `webhook.dispatcher.ts`. Rule 12 compliant.
 */

import crypto from 'crypto';
import { env } from '../../core/config/env';
import { assertSafeExternalUrlResolved } from '../../core/security/url-guard';
import type { WebhookEnvelope, WebhookRecord } from './integrations.types';

export interface AttemptOutcome {
  status: number | null;
  bodyText: string | null;
  isSuccess: boolean;
  durationMs: number;
  retryable: boolean;
}

export const DEFAULT_TIMEOUT_MS = 8000;
/** Delay inserted BEFORE attempt N+1 (index 0 = before attempt 2). */
export const BACKOFF_MS = [1000, 5000];

export const backoffFor = (nextAttempt: number): number =>
  BACKOFF_MS[Math.min(nextAttempt - 2, BACKOFF_MS.length - 1)] ?? BACKOFF_MS[BACKOFF_MS.length - 1];

/** 408 (timeout), 425 (too early), 429 (rate limited) and 5xx are worth retrying. */
export const isRetryableStatus = (status: number | null): boolean => {
  if (status === null) return true; // network error / timeout
  if (status === 408 || status === 425 || status === 429) return true;
  return status >= 500;
};

export class WebhookSender {
  public static sign(secret: string, payload: string): string {
    return crypto.createHmac('sha256', secret).update(payload).digest('hex');
  }

  public static headers(
    envelope: WebhookEnvelope,
    signature: string,
    attempt: number,
    maxAttempts: number
  ): Record<string, string> {
    return {
      'Content-Type': 'application/json',
      'User-Agent': 'Nasven-Webhooks/1.0',
      'X-Nasven-Event': String(envelope.event),
      'X-Nasven-Signature': `sha256=${signature}`,
      'X-Nasven-Delivery': envelope.id,
      'X-Nasven-Attempt': `${attempt}/${maxAttempts}`,
    };
  }

  /** Performs exactly one HTTP attempt. Never throws. */
  public static async sendOnce(
    webhook: WebhookRecord,
    envelope: WebhookEnvelope,
    signature: string,
    attempt: number,
    maxAttempts: number,
    timeoutMs: number = DEFAULT_TIMEOUT_MS
  ): Promise<AttemptOutcome> {
    const serialized = JSON.stringify(envelope);
    const start = Date.now();
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      if (env.NODE_ENV !== 'test') {
        // Resolved-IP SSRF check (audit 2026-12-13): literal-host checks alone
        // miss DNS-rebinding hostnames that resolve to private addresses.
        await assertSafeExternalUrlResolved(webhook.url);
      }
      const response = await fetch(webhook.url, {
        method: 'POST',
        headers: this.headers(envelope, signature, attempt, maxAttempts),
        body: serialized,
        redirect: 'error',
        signal: controller.signal,
      });

      // Stream-cap the response body instead of buffering it whole (a hostile
      // endpoint could otherwise stream unbounded memory into the API process).
      let bodyText = '';
      if (response.body) {
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let received = 0;
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          received += value.byteLength;
          if (received <= 64 * 1024) bodyText += decoder.decode(value, { stream: true });
          if (received > 64 * 1024) {
            await reader.cancel().catch(() => {});
            break;
          }
        }
        bodyText = bodyText.slice(0, 1000);
      } else {
        bodyText = (await response.text()).slice(0, 1000);
      }
      return {
        status: response.status,
        bodyText,
        isSuccess: response.ok,
        durationMs: Date.now() - start,
        retryable: !response.ok && isRetryableStatus(response.status),
      };
    } catch (err: any) {
      const isTimeout = err?.name === 'AbortError';
      // Guard rejections (SSRF-blocked URL) are final config errors — retrying
      // the same URL can never succeed and only amplifies load.
      const blocked = /forbidden|Outbound requests|Only HTTP|Embedded credentials|Invalid webhook URL/i.test(err?.message || '');
      return {
        status: isTimeout ? 408 : 502,
        bodyText: `Delivery Error: ${err?.message || 'unknown error'}`.slice(0, 1000),
        isSuccess: false,
        durationMs: Date.now() - start,
        retryable: !blocked,
      };
    } finally {
      clearTimeout(timeoutId);
    }
  }
}
