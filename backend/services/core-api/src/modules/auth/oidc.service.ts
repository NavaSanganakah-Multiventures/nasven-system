/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * OpenID Connect Core 1.0 Provider Service
 * Handles Discovery, JWKS, ID Token signing (RS256/HS256), and UserInfo claims.
 */

import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { Context } from 'hono';
import { env } from '../../core/config/env';
import { db } from '../../core/db/pool';
import { sessionPolicy } from '../../core/security/session-policy';
import { resolveActiveMembership } from './org-resolution.helper';

export interface IdTokenInput {
  issuer: string;
  clientId: string;
  userId: string;
  email: string;
  fullName: string;
  emailVerified: boolean;
  orgId: string;
  role: string;
  isSuperAdmin: boolean;
  accessToken: string;
  scope: string;
  nonce?: string | null;
  authTime?: number;
}

export function resolveOidcIssuer(c?: Context): string {
  if (env.OIDC_ISSUER) return env.OIDC_ISSUER.replace(/\/+$/, '');
  if (!c) return 'http://127.0.0.1:3000';
  try {
    return new URL(c.req.url).origin.replace(/\/+$/, '');
  } catch {
    return 'http://127.0.0.1:3000';
  }
}

function activeSigningAlg(): 'RS256' | 'HS256' {
  return env.OIDC_PRIVATE_KEY ? 'RS256' : 'HS256';
}

function computeAtHash(accessToken: string): string {
  const digest = crypto.createHash('sha256').update(accessToken).digest();
  return digest.subarray(0, 16).toString('base64url');
}

export class OidcService {
  public static getDiscovery(issuer: string) {
    const alg = activeSigningAlg();
    return {
      issuer,
      authorization_endpoint: `${issuer}/api/v1/oauth/authorize`,
      token_endpoint: `${issuer}/api/v1/oauth/token`,
      userinfo_endpoint: `${issuer}/api/v1/oauth/userinfo`,
      jwks_uri: `${issuer}/.well-known/jwks.json`,
      end_session_endpoint: `${issuer}/api/v1/oauth/logout`,
      response_types_supported: ['code'],
      subject_types_supported: ['public'],
      id_token_signing_alg_values_supported: alg === 'RS256' ? ['RS256', 'HS256'] : ['HS256'],
      scopes_supported: ['openid', 'profile', 'email'],
      token_endpoint_auth_methods_supported: ['client_secret_post', 'none'],
      code_challenge_methods_supported: ['S256'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      claims_supported: [
        'sub',
        'iss',
        'aud',
        'exp',
        'iat',
        'auth_time',
        'nonce',
        'at_hash',
        'email',
        'email_verified',
        'name',
        'org_id',
        'role',
        'is_superadmin',
      ],
    };
  }

  public static getJwks() {
    if (!env.OIDC_PRIVATE_KEY) return { keys: [] };
    try {
      const publicKey = crypto.createPublicKey(env.OIDC_PRIVATE_KEY);
      const jwk = publicKey.export({ format: 'jwk' }) as Record<string, unknown>;
      return {
        keys: [
          {
            ...jwk,
            kid: env.OIDC_KEY_ID,
            use: 'sig',
            alg: 'RS256',
          },
        ],
      };
    } catch {
      return { keys: [] };
    }
  }

  public static signIdToken(input: IdTokenInput): string {
    const now = Math.floor(Date.now() / 1000);
    const scopes = new Set(input.scope.split(/\s+/).filter(Boolean));
    const claims: Record<string, unknown> = {
      iss: input.issuer,
      sub: input.userId,
      aud: input.clientId,
      iat: now,
      // ID token lifetime aligned with the access-token TTL (was a fixed
      // 2h while access tokens live 15 minutes); auth_time carries the
      // real authentication moment for max_age/step-up checks.
      exp: now + sessionPolicy.accessTtlSeconds,
      auth_time: input.authTime || now,
      at_hash: computeAtHash(input.accessToken),
    };
    if (input.nonce) claims.nonce = input.nonce;
    if (scopes.has('email') || scopes.has('openid')) {
      claims.email = input.email;
      claims.email_verified = input.emailVerified;
    }
    if (scopes.has('profile') || scopes.has('openid')) {
      claims.name = input.fullName;
      claims.org_id = input.orgId;
      claims.role = input.role;
      claims.is_superadmin = input.isSuperAdmin;
    }

    const alg = activeSigningAlg();
    if (alg === 'RS256') {
      return jwt.sign(claims, env.OIDC_PRIVATE_KEY, {
        algorithm: 'RS256',
        keyid: env.OIDC_KEY_ID,
      });
    }
    return jwt.sign(claims, env.JWT_ACCESS_SECRET, {
      algorithm: 'HS256',
      keyid: env.OIDC_KEY_ID,
    });
  }

  public static async getUserInfo(userId: string) {
    const res = await db.query(
      `SELECT id, email, full_name, is_verified, is_superadmin, last_active_org_id
       FROM users WHERE id = $1`,
      [userId]
    );
    const user = res.rows[0];
    if (!user) return null;

    const active = await resolveActiveMembership(user.id, user.last_active_org_id || null);
    return {
      sub: user.id,
      name: user.full_name,
      email: user.email,
      email_verified: Boolean(user.is_verified),
      org_id: active.orgId,
      role: active.role,
      permissions: active.permissions,
      is_superadmin: Boolean(user.is_superadmin),
    };
  }
}
