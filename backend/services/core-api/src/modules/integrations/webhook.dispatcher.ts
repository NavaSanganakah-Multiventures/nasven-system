/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Webhook Delivery Dispatcher — retries, backoff and attempt telemetry
 *
 * Behaviour:
 *  - Attempt 1 is always awaited by the caller (fast path, no added latency).
 *  - Failed attempts are retried with exponential backoff (1s, 5s) in the
 *    background, so an API response never waits for a slow subscriber.
 *  - Only transient failures are retried: network errors, timeouts, 408, 425,
 *    429 and 5xx. A 4xx contract error is final (the receiver rejected it).
 *  - Every attempt writes its own row in `organization_webhook_logs` with the
 *    attempt number, the shared delivery id and the next retry time, so the
 *    integrations console shows the complete delivery story.
 *
 * Transport lives in `webhook.sender.ts`. Rule 12 compliant: sub-250 lines.
 */

import { logger } from '../../core/observability/logger';
import { integrations } from '../../core/config/env.integrations';
import {
  metrics,
  WEBHOOK_ATTEMPTS_TOTAL,
  WEBHOOK_DELIVERIES_TOTAL,
} from '../../core/observability/metrics.registry';
import { backoffFor, WebhookSender } from './webhook.sender';
import type { AttemptOutcome } from './webhook.sender';
import { WebhookDeliveryLogStore } from './webhook.delivery-log';
import type { WebhookDeliveryLog, WebhookEnvelope, WebhookRecord } from './integrations.types';

export interface DeliveryOptions {
  /** Total attempts including the first one. Default: 3 (env override allowed). */
  maxAttempts?: number;
  /** When false the caller waits for every attempt (used by the Test button). */
  retryInBackground?: boolean;
  timeoutMs?: number;
}

const DEFAULT_MAX_ATTEMPTS = 3;
type AttemptCounter = ReturnType<typeof metrics.counter>;

const resolveMaxAttempts = (requested?: number): number => {
  if (requested && requested > 0) return Math.min(requested, 5);
  const fromEnv = integrations.webhookMaxAttempts();
  if (fromEnv > 0) return fromEnv;
  return DEFAULT_MAX_ATTEMPTS;
};

const outcomeLabel = (outcome: AttemptOutcome): string => {
  if (outcome.isSuccess) return 'success';
  return outcome.retryable ? 'retryable_failure' : 'permanent_failure';
};

export class WebhookDispatcher {
  public static sign(secret: string, payload: string): string {
    return WebhookSender.sign(secret, payload);
  }

  private static attemptsCounter(): AttemptCounter {
    return metrics.counter(
      WEBHOOK_ATTEMPTS_TOTAL,
      'Webhook delivery attempts by outcome',
      ['outcome']
    );
  }

  /**
   * Delivers a webhook envelope, logging every attempt.
   * Returns the log row of the FIRST attempt; further attempts continue in the
   * background when `retryInBackground` is true (default).
   */
  public static async deliver(
    webhook: WebhookRecord,
    envelope: WebhookEnvelope,
    options: DeliveryOptions = {}
  ): Promise<WebhookDeliveryLog> {
    const maxAttempts = resolveMaxAttempts(options.maxAttempts);
    const timeoutMs = options.timeoutMs;
    const background = options.retryInBackground ?? true;
    const signature = WebhookSender.sign(webhook.secret, JSON.stringify(envelope));
    const attemptsCounter = this.attemptsCounter();
    const deliveriesCounter = metrics.counter(
      WEBHOOK_DELIVERIES_TOTAL,
      'Webhook deliveries by final outcome',
      ['outcome']
    );

    const first = await WebhookSender.sendOnce(webhook, envelope, signature, 1, maxAttempts, timeoutMs);
    const firstNextRetry =
      !first.isSuccess && first.retryable && maxAttempts > 1
        ? new Date(Date.now() + backoffFor(2)).toISOString()
        : null;
    const firstLog = await WebhookDeliveryLogStore.record(webhook, envelope, first, 1, maxAttempts, firstNextRetry);
    attemptsCounter.inc({ outcome: outcomeLabel(first) });

    if (first.isSuccess) {
      deliveriesCounter.inc({ outcome: 'success' });
      return firstLog;
    }
    if (!first.retryable || maxAttempts === 1) {
      deliveriesCounter.inc({ outcome: 'failed' });
      return firstLog;
    }

    if (!background) {
      await this.runRemainingAttempts(webhook, envelope, signature, maxAttempts, timeoutMs, 2, attemptsCounter);
      return firstLog;
    }

    this.scheduleInBackground(webhook, envelope, signature, maxAttempts, timeoutMs, 2, attemptsCounter);
    return firstLog;
  }

  private static scheduleInBackground(
    webhook: WebhookRecord,
    envelope: WebhookEnvelope,
    signature: string,
    maxAttempts: number,
    timeoutMs: number | undefined,
    nextAttempt: number,
    attemptsCounter: AttemptCounter
  ): void {
    if (nextAttempt > maxAttempts) return;

    const timer = setTimeout(() => {
      void (async () => {
        try {
          const done = await this.attemptOnce(
            webhook,
            envelope,
            signature,
            maxAttempts,
            timeoutMs,
            nextAttempt,
            attemptsCounter
          );
          if (!done) {
            this.scheduleInBackground(
              webhook,
              envelope,
              signature,
              maxAttempts,
              timeoutMs,
              nextAttempt + 1,
              attemptsCounter
            );
          }
        } catch (err: any) {
          logger.error('webhook_retry_crashed', {
            webhook_id: webhook.id,
            attempt: nextAttempt,
            error: err?.message || 'unknown error',
          });
        }
      })();
    }, backoffFor(nextAttempt));

    // Never keep the process alive just for a retry timer.
    if (typeof timer.unref === 'function') timer.unref();
  }

  private static async runRemainingAttempts(
    webhook: WebhookRecord,
    envelope: WebhookEnvelope,
    signature: string,
    maxAttempts: number,
    timeoutMs: number | undefined,
    startAttempt: number,
    attemptsCounter: AttemptCounter
  ): Promise<void> {
    for (let attempt = startAttempt; attempt <= maxAttempts; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, backoffFor(attempt)));
      const done = await this.attemptOnce(
        webhook,
        envelope,
        signature,
        maxAttempts,
        timeoutMs,
        attempt,
        attemptsCounter
      );
      if (done) return;
    }
  }

  /** Returns true when the delivery is finished (success or permanent failure). */
  private static async attemptOnce(
    webhook: WebhookRecord,
    envelope: WebhookEnvelope,
    signature: string,
    maxAttempts: number,
    timeoutMs: number | undefined,
    attempt: number,
    attemptsCounter: AttemptCounter
  ): Promise<boolean> {
    const outcome = await WebhookSender.sendOnce(webhook, envelope, signature, attempt, maxAttempts, timeoutMs);
    const isLast = attempt >= maxAttempts || !outcome.retryable;
    const nextRetryAt = isLast ? null : new Date(Date.now() + backoffFor(attempt + 1)).toISOString();

    await WebhookDeliveryLogStore.record(webhook, envelope, outcome, attempt, maxAttempts, nextRetryAt);
    attemptsCounter.inc({ outcome: outcomeLabel(outcome) });

    if (!outcome.isSuccess) {
      logger.warn('webhook_attempt_failed', {
        webhook_id: webhook.id,
        delivery_id: envelope.id,
        attempt,
        max_attempts: maxAttempts,
        status: outcome.status,
        will_retry: !isLast,
      });
    }

    return isLast || outcome.isSuccess;
  }
}
