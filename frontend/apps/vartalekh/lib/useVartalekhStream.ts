"use client";

// Admin realtime hook: subscribes to the vartalekh SSE stream
// (GET /api/v1/vartalekh/dashboard/stream — superadmin only) and invokes
// `onEvent` for every non-"ready" event. Pages use it to re-fetch their
// list instantly instead of waiting for a manual reload.
//
// EventSource cannot send Authorization headers, so the access token is
// passed as a query param (`?access_token=…`) — the gateway's
// readAccessToken accepts exactly this for stream endpoints. The stream
// is same-origin via the next.config rewrite, like every other API call.
//
// Reconnects with backoff; a dropped stream never breaks the page (the
// next SSE 'ready' simply resumes live updates).

import { useEffect } from 'react';
import { getAccessToken, getVartalekhApiBaseUrl, refreshAuthSession } from './api-client';

export interface VartalekhStreamEvent {
  type: string;
  postId?: string;
  status?: string;
}

export function useVartalekhStream(onEvent: (event: VartalekhStreamEvent) => void): void {
  useEffect(() => {
    let source: EventSource | null = null;
    let retryTimer: number | undefined;
    let stopped = false;
    let attempt = 0;

    const connect = async () => {
      if (stopped) return;
      // The access token is memory-only now: on first load it may not exist
      // yet (cookie bootstrap still in flight), and after ~15 minutes the
      // captured one expires. Re-read per attempt and mint from the cookie
      // when missing instead of giving up for the whole visit.
      let token = getAccessToken();
      if (!token) {
        token = await refreshAuthSession().catch(() => null);
      }
      if (stopped || !token) return;
      const url = `${getVartalekhApiBaseUrl()}/dashboard/stream?access_token=${encodeURIComponent(token)}`;
      source = new EventSource(url);
      source.addEventListener('vartalekh', (e: MessageEvent) => {
        attempt = 0;
        try {
          const parsed = JSON.parse(String(e.data)) as VartalekhStreamEvent;
          if (parsed?.type && parsed.type !== 'ready') onEvent(parsed);
        } catch {
          /* malformed frame — ignore */
        }
      });
      source.onerror = () => {
        source?.close();
        if (stopped) return;
        attempt = Math.min(attempt + 1, 6);
        const backoff = Math.min(2000 * attempt, 15000);
        retryTimer = window.setTimeout(connect, backoff);
      };
    };

    void connect();
    return () => {
      stopped = true;
      if (retryTimer) window.clearTimeout(retryTimer);
      source?.close();
    };
    // onEvent identity changes per render in some pages; subscribe once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
