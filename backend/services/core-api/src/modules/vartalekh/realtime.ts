/**
 * VartaLekh realtime hub — in-memory SSE fan-out for admin screens.
 *
 * Why SSE and not WebSocket here: the browser→gateway path is HTTPS via
 * next.config rewrites / Cloudflare (no raw WS upgrade), so a one-way
 * server→admin event stream over plain HTTPS is the reliable instant
 * channel. Events are tiny hints ("posts changed"); clients re-fetch
 * their list on receipt, so a missed event (reconnect, isolate switch)
 * only delays freshness, never corrupts state.
 *
 * In-process only: on VPS (single Node process) delivery is immediate;
 * on Workers each isolate keeps its own set and events may miss other
 * isolates — acceptable for admin dashboards, which also re-fetch.
 */

export type VartalekhRealtimeEvent =
  | { type: 'post.created'; postId: string; status: string }
  | { type: 'post.updated'; postId: string; status?: string }
  | { type: 'post.deleted'; postId: string }
  | { type: 'artist.applied' }
  | { type: 'artist.decided' };

type Writer = (event: VartalekhRealtimeEvent) => void;

const subscribers = new Set<Writer>();

/** Subscribe a stream writer; returns the unsubscribe function. */
export function subscribeVartalekhRealtime(writer: Writer): () => void {
  subscribers.add(writer);
  return () => {
    subscribers.delete(writer);
  };
}

/** Fan an event out to every connected admin stream. Never throws. */
export function broadcastVartalekhRealtime(event: VartalekhRealtimeEvent): void {
  for (const writer of subscribers) {
    try {
      writer(event);
    } catch {
      subscribers.delete(writer);
    }
  }
}

/** Current subscriber count (diagnostics/tests). */
export function vartalekhRealtimeSubscriberCount(): number {
  return subscribers.size;
}
