import { CoworkError } from './cowork.types';

/** One bounded upstream request, from fetch headers through the last body read. */
export function createCoworkRunDeadline(timeoutMs: number, parent?: AbortSignal) {
  if (!Number.isInteger(timeoutMs) || timeoutMs <= 0 || timeoutMs > 2_147_483_647) {
    throw new RangeError('Invalid Cowork run deadline');
  }
  const controller = new AbortController();
  let timedOut = false;
  const relay = () => controller.abort();
  if (parent?.aborted) relay();
  else parent?.addEventListener('abort', relay, { once: true });
  const timer = setTimeout(() => {
    if (!controller.signal.aborted) { timedOut = true; controller.abort(); }
  }, timeoutMs);

  function failure(error?: unknown): CoworkError {
    if (timedOut) return new CoworkError(504, 'AGENT_TIMEOUT', 'एजेंट का अनुरोध समय-सीमा में पूरा नहीं हुआ');
    if (controller.signal.aborted) return new CoworkError(499, 'AGENT_CANCELLED', 'एजेंट का अनुरोध रद्द हुआ');
    if (error instanceof CoworkError) return error;
    // Preserve only known network categories; never include raw error text,
    // URLs, provider responses or credentials in the client-visible result.
    let current: unknown = error;
    // Fetch and body-read errors may carry codes directly or wrap their cause.
    // Bound traversal even for malformed or cyclic cause chains.
    for (let depth = 0; depth < 4 && current && typeof current === 'object'; depth++) {
      const { code, cause } = current as { code?: unknown; cause?: unknown };
      if (code === 'ENOTFOUND' || code === 'EAI_AGAIN') {
        return new CoworkError(502, 'AGENT_DNS_ERROR', 'एजेंट सेवा का पता नहीं मिला');
      }
      if (code === 'ECONNREFUSED' || code === 'ECONNRESET') {
        return new CoworkError(502, 'AGENT_CONNECTION_ERROR', 'एजेंट सेवा का नेटवर्क संपर्क विफल रहा');
      }
      if (code === 'ETIMEDOUT' || code === 'UND_ERR_CONNECT_TIMEOUT') {
        return new CoworkError(504, 'AGENT_CONNECTION_TIMEOUT', 'एजेंट सेवा से संपर्क की समय-सीमा समाप्त हुई');
      }
      current = cause;
    }
    return new CoworkError(502, 'AGENT_UNAVAILABLE', 'एजेंट सेवा उपलब्ध नहीं है');
  }
  function throwIfAborted(): void {
    if (controller.signal.aborted) throw failure();
  }
  // A body reader which never settles must not keep the generator alive.
  // Attach handlers to the original promise even after abort so later rejection
  // is observed, and remove the listener after every settled read.
  function wait<T>(pending: Promise<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      const onAbort = () => { cleanup(); reject(failure()); };
      const cleanup = () => controller.signal.removeEventListener('abort', onAbort);
      controller.signal.addEventListener('abort', onAbort, { once: true });
      pending.then(
        value => { cleanup(); resolve(value); },
        error => { cleanup(); reject(failure(error)); }
      );
      if (controller.signal.aborted) onAbort();
    });
  }
  function dispose(): void {
    clearTimeout(timer);
    parent?.removeEventListener('abort', relay);
  }
  return { signal: controller.signal, failure, throwIfAborted, wait, dispose };
}
