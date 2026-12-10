/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Asterisk ARI client (HTTP only — no WebSocket, stateless-friendly).
 *
 * The backend only needs to CREATE and DESTROY channels: originate both
 * legs into the `nasven-call` dialplan context, where Asterisk answers and
 * joins them into a ConfBridge room. Audio never touches the backend.
 *
 * Rule 18: configuration comes from env.ts (ASTERISK_ARI_URL/USERNAME/PASSWORD).
 */

import { env } from '../../core/config/env';

export class AriError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number
  ) {
    super(message);
    this.name = 'AriError';
  }
}

function basicAuth(username: string, password: string): string {
  const raw = `${username}:${password}`;
  const encoded =
    typeof Buffer !== 'undefined'
      ? Buffer.from(raw, 'utf8').toString('base64')
      : btoa(raw);
  return `Basic ${encoded}`;
}

async function ariFetch<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const cfg = env.ASTERISK_ARI;
  if (!cfg) throw new AriError('TELEPHONY_NOT_CONFIGURED', 'Telephony is not configured.', 503);

  const res = await fetch(`${cfg.url}/ari${path}`, {
    ...init,
    headers: {
      Authorization: basicAuth(cfg.username, cfg.password),
      'Content-Type': 'application/json',
      ...((init.headers as Record<string, string>) ?? {}),
    },
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new AriError(
      res.status === 404 ? 'CHANNEL_NOT_FOUND' : 'ARI_ERROR',
      text || `Asterisk answered ${res.status}`,
      res.status
    );
  }
  // ARI answers 204 No Content for deletes.
  const text = await res.text().catch(() => '');
  return (text ? JSON.parse(text) : null) as T;
}

export interface OriginateOptions {
  /** PJSIP/<extension> or PJSIP/<trunk>/<number> */
  endpoint: string;
  /** Dialplan context that answers and joins ConfBridge. */
  context: string;
  extension?: string;
  priority?: number;
  callerId?: string;
  variables?: Record<string, string>;
}

export interface AriChannel {
  id: string;
  name: string;
  state: string;
}

export const ari = {
  enabled(): boolean {
    return env.ASTERISK_ARI !== null;
  },

  /** Create a channel and hand it to the dialplan (POST /ari/channels). */
  async originate(opts: OriginateOptions): Promise<AriChannel> {
    const params = new URLSearchParams({
      endpoint: opts.endpoint,
      context: opts.context,
      extension: opts.extension || 's',
      priority: String(opts.priority ?? 1),
    });
    if (opts.callerId) params.set('callerId', opts.callerId);
    for (const [key, value] of Object.entries(opts.variables || {})) {
      params.append('variables', `${key}=${value}`);
    }
    return ariFetch<AriChannel>(`/channels?${params.toString()}`, { method: 'POST' });
  },

  /** Hang up one channel (DELETE /ari/channels/:id). */
  async hangup(channelId: string): Promise<void> {
    await ariFetch<null>(`/channels/${encodeURIComponent(channelId)}`, { method: 'DELETE' }).catch(
      (err: unknown) => {
        // An already-gone channel is not an error for the caller.
        if (err instanceof AriError && err.code === 'CHANNEL_NOT_FOUND') return null;
        throw err;
      }
    );
  },

  /** List live channels (used to reconcile call state). */
  async listChannels(): Promise<AriChannel[]> {
    return ariFetch<AriChannel[]>('/channels');
  },
};
