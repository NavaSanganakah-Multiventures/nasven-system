'use client';

import Script from 'next/script';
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
    }).catch(fail);
    return () => {
      controller.abort();
      if (id !== undefined) widget?.remove(id);
    };
  }, [ready, onToken]);

  return (
    <div className="mb-4 text-xs text-mist-300">
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        onReady={() => setReady(true)} onError={() => setState('failed')} />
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
