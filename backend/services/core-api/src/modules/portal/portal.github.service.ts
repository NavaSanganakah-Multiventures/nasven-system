/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal — GitHub App Connector (Rule 16 §3.4)
 *
 * Our own GitHub App is installed on the client's account. We store only the
 * immutable installation_id; access tokens are minted on demand with a 1-hour
 * TTL and are never persisted, logged or returned in a response body.
 *
 * Nothing here provisions anything — the App itself is registered by a human
 * (Rule 08 §10).
 */

import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { db } from '../../core/db/pool';
import { PortalCryptoService } from './portal.crypto.service';
import { PortalConnectionRow } from './portal.types';

const GITHUB_API = 'https://api.github.com';
const TOKEN_TTL_SECONDS = 3600; // 1 hour, per the blueprint
const APP_JWT_TTL_SECONDS = 540; // GitHub caps app JWTs at 10 minutes

export interface InstallationToken {
  token: string;
  expiresAt: string;
}

export interface InstallationSummary {
  installationId: string;
  accountLogin: string;
  accountType: string;
  repositorySelection: string;
}

function appId(): string {
  return (process.env.GITHUB_APP_ID || '').trim();
}

function appName(): string {
  return (process.env.GITHUB_APP_NAME || 'nasven-app').trim();
}

function privateKey(): string {
  // .env stores the key with literal \n escapes; normalise before signing.
  return (process.env.GITHUB_APP_PRIVATE_KEY || '').replace(/\\n/g, '\n').trim();
}

export class PortalGithubService {
  /** True when the App credentials exist. Never reveals the key. */
  public static isConfigured(): boolean {
    return appId().length > 0 && privateKey().length > 0;
  }

  public static appName(): string {
    return appName();
  }

  /** Generates the 1-click GitHub App installation URL. */
  public static getAppInstallUrl(orgId?: string): string {
    const base = `https://github.com/apps/${appName()}/installations/new`;
    return orgId ? `${base}?state=${encodeURIComponent(orgId)}` : base;
  }

  /** Short-lived App JWT (RS256), used only to call the App endpoints. */
  private static appJwt(): string {
    if (!this.isConfigured()) {
      throw new Error(
        '[PORTAL-GITHUB] GITHUB_APP_ID / GITHUB_APP_PRIVATE_KEY are not configured'
      );
    }
    const now = Math.floor(Date.now() / 1000);
    return jwt.sign(
      { iat: now - 60, exp: now + APP_JWT_TTL_SECONDS, iss: appId() },
      privateKey(),
      { algorithm: 'RS256' }
    );
  }

  private static async call(path: string, init?: RequestInit): Promise<any> {
    const res = await fetch(`${GITHUB_API}${path}`, {
      ...init,
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${this.appJwt()}`,
        'X-GitHub-Api-Version': '2022-11-28',
        ...(init?.headers || {}),
      },
    });
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      const message = (body && (body.message as string)) || `GitHub returned ${res.status}`;
      throw new Error(`[PORTAL-GITHUB] ${path} failed: ${message}`);
    }
    return body;
  }

  /**
   * Confirms an installation belongs to the App and returns who owns it.
   * Used by the 1-click connect flow before the row is written.
   */
  public static async verifyInstallation(installationId: string): Promise<InstallationSummary> {
    if (!/^\d+$/.test(installationId)) {
      throw new Error('[PORTAL-GITHUB] installationId must be numeric');
    }
    const body = await this.call(`/app/installations/${installationId}`);
    return {
      installationId: String(body.id),
      accountLogin: body.account?.login ?? 'unknown',
      accountType: body.account?.type ?? 'unknown',
      repositorySelection: body.repository_selection ?? 'unknown',
    };
  }

  /**
   * Mints a fresh installation access token. The caller must use it and drop
   * it — there is deliberately no cache, because a cache is a stored token.
   */
  public static async mintInstallationToken(installationId: string): Promise<InstallationToken> {
    if (!/^\d+$/.test(installationId)) {
      throw new Error('[PORTAL-GITHUB] installationId must be numeric');
    }
    const body = await this.call(`/app/installations/${installationId}/access_tokens`, {
      method: 'POST',
    });
    const issued = new Date();
    const expiresAt = new Date(issued.getTime() + TOKEN_TTL_SECONDS * 1000).toISOString();
    return { token: String(body.token), expiresAt };
  }

  /**
   * Retrieves an installation token for the given organization's connected GitHub App.
   */
  public static async getOrgInstallationToken(orgId: string): Promise<InstallationToken> {
    const res = await db.query<PortalConnectionRow>(
      `SELECT external_id, secret_ciphertext, secret_iv, key_version, status
       FROM portal_connections
       WHERE org_id = $1 AND provider = 'github' AND status = 'ACTIVE'`,
      [orgId]
    );
    if (!res.rows.length) {
      throw new Error('[PORTAL-GITHUB] No active GitHub connection for this organization');
    }
    const row = res.rows[0];
    let installationId = row.external_id;
    if (!installationId) {
      try {
        const revealed = PortalCryptoService.decrypt(
          row.secret_ciphertext,
          row.secret_iv,
          row.key_version
        );
        if (/^\d+$/.test(revealed)) {
          installationId = revealed;
        }
      } catch {
        // ignore decryption failure
      }
    }
    if (!installationId || !/^\d+$/.test(installationId)) {
      throw new Error('[PORTAL-GITHUB] Invalid or missing installation ID for GitHub connection');
    }

    if (!this.isConfigured()) {
      // Test-only escape hatch, and deliberately double-gated: NODE_ENV=test
      // alone is not enough, because a test pointed at a real database must
      // still fail fast instead of pretending GitHub answered (Rule 16 §3.7).
      if (process.env.NODE_ENV === 'test' && process.env.PORTAL_ALLOW_TEST_GITHUB_MOCK === '1') {
        return {
          token: 'mock-gh-installation-token',
          expiresAt: new Date(Date.now() + 3600000).toISOString(),
        };
      }
      throw new Error(
        '[PORTAL-GITHUB] GitHub App credentials (GITHUB_APP_ID / GITHUB_APP_PRIVATE_KEY) not configured on server'
      );
    }

    return await this.mintInstallationToken(installationId);
  }

  /** Stable fingerprint for audit metadata — proves which App acted, not the key. */
  public static appFingerprint(): string {
    return crypto
      .createHash('sha256')
      .update(`${appId()}:${privateKey().length}`)
      .digest('hex')
      .slice(0, 12);
  }
}
