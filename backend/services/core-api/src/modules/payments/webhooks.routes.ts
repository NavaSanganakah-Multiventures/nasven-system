/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Public webhook endpoints (HMAC signature is the auth, no session).
 *
 * Mounted under /webhook by payments.routes.ts. Each Razorpay account has
 * its own endpoint and its own signing secret:
 *   /webhook/razorpay            -> platform account
 *   /webhook/razorpay/astrology  -> astrology account
 *   /webhook/zoho                -> Zoho Payments
 */

import { Hono } from 'hono';
import type { Context } from 'hono';
import { logger, sanitizeLogError } from '../../core/observability/logger';
import { handleRazorpayWebhook } from './razorpay.webhook';
import { handleZohoWebhook } from './zoho.webhook';

export const webhooksRouter = new Hono();

/** Razorpay server-to-server webhook (platform account). Public: the HMAC signature is the auth. */
webhooksRouter.post('/razorpay', async (c: Context) => {
  const raw = await c.req.text();

  try {
    const outcome = await handleRazorpayWebhook(
      raw,
      c.req.header('x-razorpay-signature'),
      c.req.header('x-razorpay-event-id'),
      'platform'
    );

    if (!outcome.accepted) {
      return c.json(
        { success: false, error: { code: 'WEBHOOK_REJECTED', message: outcome.reason ?? 'rejected' } },
        400
      );
    }
    return c.json({ success: true, data: outcome });
  } catch (error) {
    logger.error('payments.webhook_failed', { gateway: 'razorpay', error: sanitizeLogError(error) });
    return c.json(
      { success: false, error: { code: 'WEBHOOK_FAILED', message: 'Webhook processing failed.' } },
      400
    );
  }
});

/** Astrology Razorpay account webhook — its own signing secret. */
webhooksRouter.post('/razorpay/astrology', async (c: Context) => {
  const raw = await c.req.text();
  try {
    const outcome = await handleRazorpayWebhook(
      raw,
      c.req.header('x-razorpay-signature'),
      c.req.header('x-razorpay-event-id'),
      'astrology'
    );
    if (!outcome.accepted) {
      return c.json(
        { success: false, error: { code: 'WEBHOOK_REJECTED', message: outcome.reason ?? 'rejected' } },
        400
      );
    }
    return c.json({ success: true, data: outcome });
  } catch (error) {
    logger.error('payments.webhook_failed', { gateway: 'razorpay_astrology', error: sanitizeLogError(error) });
    return c.json(
      { success: false, error: { code: 'WEBHOOK_FAILED', message: 'Webhook processing failed.' } },
      400
    );
  }
});

/** Zoho Payments server-to-server webhook. Public: X-Zoho-Webhook-Signature is the auth. */
webhooksRouter.post('/zoho', async (c: Context) => {
  const raw = await c.req.text();
  try {
    const outcome = await handleZohoWebhook(
      raw,
      c.req.header('x-zoho-webhook-signature'),
      c.req.header('x-zoho-event-id')
    );
    if (!outcome.accepted) {
      return c.json(
        { success: false, error: { code: 'WEBHOOK_REJECTED', message: outcome.reason ?? 'rejected' } },
        400
      );
    }
    return c.json({ success: true, data: outcome });
  } catch (error) {
    logger.error('payments.webhook_failed', { gateway: 'zoho', error: sanitizeLogError(error) });
    return c.json(
      { success: false, error: { code: 'WEBHOOK_FAILED', message: 'Webhook processing failed.' } },
      400
    );
  }
});

