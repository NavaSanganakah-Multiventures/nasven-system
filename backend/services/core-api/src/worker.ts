/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cloudflare Workers Entry Point (ADDITIVE — the VPS keeps using server.ts)
 *
 * This file is not imported by server.ts and therefore changes nothing for the
 * current dedicated-VPS deployment. It exists so the same Hono app can be
 * deployed to Cloudflare Workers; the runtime is chosen in core/adapters/db/
 * from the RUNTIME env value, not here.
 *
 * Bindings are handed to core/runtime/bindings.ts, which the adapters read.
 * A module-level holder is used instead of mutating process.env because Worker
 * isolates are reused across requests.
 */

import { app } from './index';
import { EventDispatcher } from './core/events/event.dispatcher';
import { CoworkScheduler } from './modules/cowork/cowork-scheduler';
import { setBindings } from './core/runtime/bindings';
import type { RuntimeBindings } from './core/runtime/bindings';

/** Minimal structural types — keeps `tsc --noEmit` green without adding
 *  @cloudflare/workers-types as a dependency. */
interface WorkerExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

interface ScheduledController {
  scheduledTime: number;
  cron: string;
}

const worker = {
  /** HTTP traffic — the whole Hono app is mounted unchanged. */
  async fetch(request: Request, env: RuntimeBindings): Promise<Response> {
    setBindings(env);
    return app.fetch(request);
  },

  /**
   * Cron Trigger. Cron's minimum interval is 60 seconds, so this is only for
   * housekeeping; the 5-second AI Staff dispatcher moves to Queues.
   */
  async scheduled(
    controller: ScheduledController,
    env: RuntimeBindings,
    ctx: WorkerExecutionContext
  ): Promise<void> {
    setBindings(env);
    console.log('[NASVEN-WORKER] cron fired', controller.cron);
    ctx.waitUntil(
      EventDispatcher.tick()
        .then((result) => {
          console.log('[NASVEN-WORKER] dispatcher tick', result);
        })
        .catch((err: unknown) => {
          console.error('[NASVEN-WORKER] dispatcher tick failed', err);
        })
    );
    ctx.waitUntil(
      CoworkScheduler.tick()
        .then((result) => {
          console.log('[NASVEN-WORKER] cowork tick', result);
        })
        .catch((err: unknown) => {
          console.error('[NASVEN-WORKER] cowork tick failed', err);
        })
    );
  },

  /** Queue consumer — one event per message. */
  async queue(_batch: unknown, env: RuntimeBindings): Promise<void> {
    setBindings(env);
    await EventDispatcher.tick();
    await CoworkScheduler.tick().catch(() => undefined);
  },
};

export default worker;
