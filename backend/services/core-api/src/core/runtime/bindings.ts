/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Runtime bindings holder (Rule 18 §2)
 *
 * Cloudflare Workers pass bindings (Hyperdrive, R2, Queues) per request, but
 * adapters are called from deep inside services. This module holds the current
 * request's bindings so an adapter can read them without threading a context
 * through 500 call sites.
 *
 * On the VPS nothing ever sets these, and every getter returns null — which is
 * exactly how the node adapters know to use the local disk and the local pool.
 *
 * Only files under core/adapters/, core/runtime/ and the two entry points may
 * import this module.
 */

export interface HyperdriveBinding {
  connectionString: string;
}

export interface R2ObjectBodyLike {
  arrayBuffer(): Promise<ArrayBuffer>;
}

export interface R2BucketLike {
  put(key: string, value: ArrayBuffer | Uint8Array | string): Promise<unknown>;
  get(key: string): Promise<R2ObjectBodyLike | null>;
  delete(key: string): Promise<void>;
}

export interface RuntimeBindings {
  HYPERDRIVE?: HyperdriveBinding;
  MEDIA_BUCKET?: R2BucketLike;
  [key: string]: unknown;
}

let current: RuntimeBindings = {};

/** Called once per request from the Workers entry point. */
export function setBindings(bindings: RuntimeBindings | undefined): void {
  current = bindings ?? {};
}

export function getBindings(): RuntimeBindings {
  return current;
}

export function getHyperdriveConnectionString(): string | null {
  return current.HYPERDRIVE?.connectionString ?? null;
}

export function getMediaBucket(): R2BucketLike | null {
  return current.MEDIA_BUCKET ?? null;
}
