import type { PinnedHttpAdapter, PinnedAddress, PinnedFetchOptions, PinnedFetchResult, PinnedStream } from './index';
import { PinnedHttpError } from './index';

/** Workerd cannot pin a validated DNS IP while retaining the URL's TLS identity.
 * Fail closed until a supported transport is implemented; never use plain fetch.
 */
export class WorkersPinnedHttpAdapter implements PinnedHttpAdapter {
  async openStream(_url: URL, _pinned: PinnedAddress | null, _headers: Record<string, string>, _timeoutMs: number): Promise<PinnedStream> {
    throw new PinnedHttpError('UNSUPPORTED');
  }
  async lookup(_host: string): Promise<PinnedAddress[]> { throw new PinnedHttpError('UNSUPPORTED'); }
  async fetch(_url: URL, _pinned: PinnedAddress | null, _opts: PinnedFetchOptions): Promise<PinnedFetchResult> {
    throw new PinnedHttpError('UNSUPPORTED');
  }
}
