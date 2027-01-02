/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Scheduler-driven internal endpoints (Track B bridge)
 *
 * On the VPS the event dispatcher runs on an in-process interval. Cloud Run is
 * different: a request-scoped instance can be scaled to zero, so the same tick
 * must also be callable from outside. Cloud Scheduler (or cron) can POST here.
 *
 * The route is guarded by schedulerAuthMiddleware (shared secret or Google OIDC,
 * see SCHEDULER_AUTH) and never exposes tenant data. They are safe to call from any runtime.
 */

import { Context } from 'hono';
import { logger, sanitizeLogError } from '../../core/observability/logger';
import { EventDispatcher } from '../../core/events/event.dispatcher';

export class CronController {
  /**
   * Drains the transactional outbox once. Cloud Scheduler should call this
   * every minute when the service is allowed to scale to zero.
   */
  public static async outboxTick(c: Context) {
    try {
      const result = await EventDispatcher.tick();
      return c.json({ success: true, data: result });
    } catch (err) {
      logger.error('cron.outbox_tick_failed', { error: sanitizeLogError(err) });
      return c.json(
        { success: false, error: { code: 'OUTBOX_TICK_FAILED', message: 'Outbox tick failed.' } },
        500
      );
    }
  }
}
