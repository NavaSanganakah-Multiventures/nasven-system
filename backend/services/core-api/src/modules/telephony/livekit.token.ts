/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * LiveKit access tokens (HS256 JWT, zero extra dependencies).
 *
 * The backend only mints a room-scoped token; audio/video flows through the
 * LiveKit SFU and never touches this server. Rule 18: config from env.ts.
 */

import jwt from 'jsonwebtoken';
import { env } from '../../core/config/env';

export interface LiveKitGrant {
  room: string;
  identity: string;
  name?: string;
  ttlSeconds?: number;
  canPublish?: boolean;
}

export function livekitEnabled(): boolean {
  return Boolean(env.LIVEKIT_API_KEY && env.LIVEKIT_API_SECRET);
}

export function livekitUrl(): string {
  return env.LIVEKIT_URL;
}

/** Room name for an appointment (stable across both participants). */
export function roomForToken(token: string): string {
  return `nasven-${token.replace(/[^A-Za-z0-9-]/g, '')}`;
}

export function createLiveKitToken(grant: LiveKitGrant): string {
  const now = Math.floor(Date.now() / 1000);
  const ttl = grant.ttlSeconds ?? 7200;
  const video = {
    room: grant.room,
    roomJoin: true,
    canPublish: grant.canPublish ?? true,
    canSubscribe: true,
    canPublishData: true,
  };
  return jwt.sign(
    {
      iss: env.LIVEKIT_API_KEY,
      sub: grant.identity,
      name: grant.name,
      video,
      iat: now,
      exp: now + ttl,
    },
    env.LIVEKIT_API_SECRET,
    { algorithm: 'HS256' }
  );
}
