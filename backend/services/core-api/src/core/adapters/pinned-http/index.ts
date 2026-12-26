/** Runtime boundary for Cowork's DNS-pinned, size-limited HTTPS imports. */
import { env } from '../../config/env';
import { NodePinnedHttpAdapter } from './pinned-http.node';
import { WorkersPinnedHttpAdapter } from './pinned-http.workers';

export interface PinnedAddress { address: string; family: 4 | 6 }
export interface PinnedFetchResult { status: number; contentType: string; body: string; sessionId?: string }
export interface PinnedStream {
  status: number;
  chunks: AsyncIterable<Uint8Array>;
  close(): void;
}
export interface PinnedFetchOptions {
  method?: 'GET' | 'POST'; headers: Record<string, string>; body?: string; maxBytes: number; timeoutMs: number;
}
export type PinnedHttpFailure = 'UNREACHABLE' | 'REDIRECT' | 'TOO_LARGE' | 'INVALID_LENGTH' | 'UNSUPPORTED';

export class PinnedHttpError extends Error {
  constructor(readonly reason: PinnedHttpFailure) { super(reason); }
}

export interface PinnedHttpAdapter {
  lookup(host: string): Promise<PinnedAddress[]>;
  fetch(url: URL, pinned: PinnedAddress | null, opts: PinnedFetchOptions): Promise<PinnedFetchResult>;
  openStream?(url: URL, pinned: PinnedAddress | null, headers: Record<string, string>, timeoutMs: number): Promise<PinnedStream>;
}

let adapter: PinnedHttpAdapter | null = null;

export function getPinnedHttpAdapter(): PinnedHttpAdapter {
  if (!adapter) adapter = env.RUNTIME === 'workers' ? new WorkersPinnedHttpAdapter() : new NodePinnedHttpAdapter();
  return adapter;
}

/** Test seam; reset with null after an isolated test. */
export function setPinnedHttpAdapter(next: PinnedHttpAdapter | null): void { adapter = next; }
