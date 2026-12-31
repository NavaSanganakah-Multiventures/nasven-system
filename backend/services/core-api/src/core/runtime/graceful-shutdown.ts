/**
 * NASVEN core-api graceful shutdown coordination.
 * Runtime operations are injected, so tests require no database or listener.
 */

export type ShutdownSignal = 'SIGTERM' | 'SIGINT';
export type ShutdownFailure = 'dispatcher_stop' | 'http_close' | 'db_close' | 'timeout';

export interface ShutdownDependencies {
  stopDispatcher(signal: ShutdownSignal): void;
  closeHttp(done: (error?: Error) => void): void;
  closeDb(): Promise<void>;
  reportFailure(reason: ShutdownFailure, signal: ShutdownSignal): void;
  exit(code: 0 | 1): void;
}

/** A signal starts one ordered shutdown; only completed, successful drains exit zero. */
export function createGracefulShutdown(deps: ShutdownDependencies, timeoutMs = 5000) {
  let started = false;

  return (signal: ShutdownSignal): void => {
    if (started) return;
    started = true;

    let failed = false;
    let finished = false;
    const recordFailure = (reason: ShutdownFailure) => {
      if (finished) return;
      failed = true;
      try {
        // Never pass raw exceptions (they may contain connection details).
        deps.reportFailure(reason, signal);
      } catch {
        // A logging failure must not prevent the remaining cleanup or exit.
      }
    };
    const finish = (code: 0 | 1) => {
      if (finished) return;
      finished = true;
      clearTimeout(watchdog);
      deps.exit(code);
    };

    // Keep the timer referenced: a pending Promise alone does not keep Node
    // alive, so an unref'ed watchdog can allow an incomplete drain to exit 0.
    const watchdog = setTimeout(() => {
      recordFailure('timeout');
      finish(1);
    }, timeoutMs);

    const drain = async () => {
      try {
        deps.stopDispatcher(signal);
      } catch {
        recordFailure('dispatcher_stop');
      }

      // Stop accepting requests and wait for active HTTP work before closing
      // the DB pool. Even if HTTP close reports an error, attempt the DB drain.
      try {
        await new Promise<void>((resolve, reject) => {
          deps.closeHttp(error => error ? reject(error) : resolve());
        });
      } catch {
        recordFailure('http_close');
      }
      if (finished) return;

      try {
        await deps.closeDb();
      } catch {
        recordFailure('db_close');
      }
      finish(failed ? 1 : 0);
    };

    void drain();
  };
}
