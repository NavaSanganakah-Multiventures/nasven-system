/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cloudflare Workers Entry Point (ADDITIVE — the VPS keeps using server.ts)
 *
 * This file is not imported by server.ts and therefore changes nothing for the
 * current dedicated-VPS deployment. It exists so the same Hono app can be
 * deployed to Cloudflare Workers once the database and storage adapters are
 * swapped (see plan/cloudflare-workers-migration.md, PR-2).
 *
 * Runtime bindings are kept in a module-level holder instead of mutating
 * process.env, because Workers isolates are reused across requests.
 */

import { app } from './index';
import { EventDispatcher } from './core/events/event.dispatcher';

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

interface HyperdriveBinding {
  connectionString: string;
}

export interface WorkerBindings {
  HYPERDRIVE?: HyperdriveBinding;
  MEDIA_BUCKET?: unknown;
  DISPATCH_QUEUE?: unknown;
  [key: string]: unknown;
}

/**
 * Bindings for the current isolate. PR-2 reads HYPERDRIVE from here when it
 * replaces the `pg` Pool in core/db/pool.ts with a Hyperdrive Client.
 */
let currentBindings: WorkerBindings = {};

export function getBindings(): WorkerBindings {
  return currentBindings;
}

/** Returns the Hyperdrive connection string, or null when not on Workers. */
export function getHyperdriveConnectionString(): string | null {
  return currentBindings.HYPERDRIVE?.connectionString ?? null;
}

function applyBindings(env: WorkerBindings): void {
  currentBindings = env ?? {};
}

export default {
  /** HTTP traffic — the whole Hono app is mounted unchanged. */
  async fetch(request: Request, env: WorkerBindings): Promise<Response> {
    applyBindings(env);
    return app.fetch(request);
  },

  /**
   * Cron Trigger. Cron's minimum interval is 60 seconds, so this is only for
   * housekeeping; the 5-second AI Staff dispatcher moves to Queues in PR-3.
   */
  async scheduled(
    controller: ScheduledController,
    env: WorkerBindings,
    ctx: WorkerExecutionContext
  ): Promise<void> {
    applyBindings(env);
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
  },

  /** Queue consumer — one event per message (wired in PR-3). */
  async queue(_batch: unknown, env: WorkerBindings): Promise<void> {
    applyBindings(env);
    await EventDispatcher.tick();
  },
};
