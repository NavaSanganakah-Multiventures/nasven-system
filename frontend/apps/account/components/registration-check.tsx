'use client';

import { useEffect, useRef, useState } from 'react';
import { registrationSiteKey } from '../lib/api';

type Widget = {
  render: (host: HTMLElement, options: Record<string, unknown>) => string;
  remove: (id: string) => void;
};

export function RegistrationCheck({onToken, retry}: {
  onToken: (token: string) => void;
  retry: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [state, setState] = useState<'waiting' | 'verified' | 'failed'>('waiting');

  // A failed next/script URL stays cached. Retry with a fresh element on remount.
  useEffect(() => {
    const api = window as Window & {turnstile?: Widget};
    if (api.turnstile) {
      const tick = window.setTimeout(() => setReady(true), 0);
      return () => window.clearTimeout(tick);
    }
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    const timer = window.setTimeout(failed, 15000);
    function failed() {
      window.clearTimeout(timer);
      script.onload = null;
      script.remove();
      setState('failed');
    }
    script.onerror = failed;
    script.onload = () => {
      window.clearTimeout(timer);
      if (api.turnstile) setReady(true);
      else failed();
    };
    document.head.appendChild(script);
    return () => {
      window.clearTimeout(timer);
      script.onload = script.onerror = null;
      if (!api.turnstile) script.remove();
    };
  }, []);

  useEffect(() => {
    if (!ready || !host.current) return;
    const target = host.current;
    const widget = (window as Window & {turnstile?: Widget}).turnstile;
    const controller = new AbortController();
    let id: string | undefined;
    const fail = () => {
      if (controller.signal.aborted) return;
      onToken('');
      setState('failed');
    };
    const deadline = window.setTimeout(() => {
      fail();
      controller.abort();
    }, 15000);
    registrationSiteKey(controller.signal).then(sitekey => {
      if (controller.signal.aborted) return;
      if (!widget) return fail();
      id = widget.render(target, {
        sitekey, action: 'register', appearance: 'interaction-only', size: 'flexible',
        retry: 'never', 'refresh-expired': 'manual',
        callback: (token: string) => {
          if (controller.signal.aborted) return;
          onToken(token);
          setState('verified');
        },
        'error-callback': fail, 'expired-callback': fail, 'timeout-callback': fail,
      });
    }).catch(fail).finally(() => window.clearTimeout(deadline));
    return () => {
      controller.abort();
      window.clearTimeout(deadline);
      if (id !== undefined) widget?.remove(id);
    };
  }, [ready, onToken]);

  return (
    <div className="mb-4 text-xs text-mist-300">
      <div ref={host} />
      <div role="status">
        {state === 'waiting' && 'सुरक्षा जाँच चल रही है…'}
        {state === 'verified' && 'सुरक्षा जाँच पूरी हुई।'}
        {state === 'failed' && (
          <button type="button" className="py-2 text-signal-400 underline" onClick={retry}>
            सुरक्षा जाँच फिर से करें
          </button>
        )}
      </div>
    </div>
  );
}
