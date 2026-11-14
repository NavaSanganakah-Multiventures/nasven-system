/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Sovereign Hosting Panel — Caddy Engine Service
 *
 * Generates the Caddyfile from the hosting_domains registry, stages uploaded
 * Cloudflare Origin CA certificates, and applies them via the privileged
 * helper (/usr/local/sbin/nasven-caddy-apply, installed by system script 0007).
 * The Node process itself NEVER runs with sudo — least privilege by design.
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { env } from '../../core/config/env';

export interface HostingDomainRow {
  id: string;
  domain: string;
  target_port: number;
  tls_mode: string;
  cert_path: string | null;
  key_path: string | null;
  notes: string | null;
  redirect_to: string | null;
  is_enabled: boolean;
  created_at?: string;
  updated_at?: string;
}

const SECURITY_HEADERS = `(security_headers) {
    header {
        Strict-Transport-Security "max-age=31536000; includeSubDomains; preload"
        X-Content-Type-Options "nosniff"
        X-Frame-Options "SAMEORIGIN"
        Referrer-Policy "strict-origin-when-cross-origin"
        Permissions-Policy "camera=(), microphone=(), geolocation=(), payment=()"
        Content-Security-Policy-Report-Only "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:; connect-src 'self' https://*.nasven.com https://*.navasanganakah.com; frame-ancestors 'self'; base-uri 'self'; form-action 'self'"
        -Server
    }
}`;

const PROXY_OPTS = `(proxy_opts) {
    header_up Host {host}
    header_up X-Real-IP {remote_host}
    header_up X-Forwarded-For {remote_host}
    header_up X-Forwarded-Proto {scheme}
    header_up Upgrade {>Upgrade}
    header_up Connection {>Connection}
}`;

export class HostingCaddyService {
  /**
   * Domain validation: lowercase hostname, no scheme/path/port allowed.
   */
  public static isValidDomain(domain: string): boolean {
    if (typeof domain !== 'string') return false;
    const d = domain.trim().toLowerCase();
    if (d.length < 4 || d.length > 253) return false;
    return /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(d);
  }

  /**
   * Generates the full Caddyfile from the domain registry.
   * Origin CA certificates are expected at /etc/ssl/nasven/<domain>/.
   */
  public static generateCaddyfile(domains: HostingDomainRow[]): string {
    const blocks: string[] = [
      '# ==============================================================================',
      '# NASVEN Sovereign Hosting Panel — AUTO-GENERATED Caddyfile',
      '# Source of truth: hosting_domains table (managed via the Admin Panel).',
      '# Do NOT edit manually — changes are overwritten on next panel apply.',
      '# ==============================================================================',
      '',
      '{',
      '    admin off',
      '}',
      '',
      SECURITY_HEADERS,
      '',
      PROXY_OPTS,
      '',
      '# Global HTTP Port 80 Handler',
      ':80 {',
      '    encode zstd gzip',
      '    redir https://{host}{uri} permanent',
      '}',
      '',
    ];

    const enabled = domains.filter((d) => d.is_enabled);
    if (enabled.length === 0) {
      blocks.push('# (no domains enabled)');
    }

    for (const d of enabled) {
      const safeDomain = d.domain.toLowerCase();
      const redirectTarget = (d.redirect_to || '').trim().toLowerCase();
      blocks.push(`# ${d.notes ? d.notes.replace(/\r?\n/g, ' ').trim() : safeDomain} (internal port ${d.target_port})`);
      blocks.push(`https://${safeDomain} {`);
      blocks.push(`    tls /etc/ssl/nasven/${safeDomain}/cert.pem /etc/ssl/nasven/${safeDomain}/key.pem`);
      blocks.push('    encode zstd gzip');
      blocks.push('    import security_headers');
      blocks.push('');
      if (redirectTarget) {
        blocks.push(`    redir https://${redirectTarget}{uri} permanent`);
      } else {
        blocks.push(`    reverse_proxy 127.0.0.1:${d.target_port} {`);
        blocks.push('        import proxy_opts');
        blocks.push('    }');
      }
      blocks.push('}');
      blocks.push('');
    }

    return blocks.join('\n');
  }

  /**
   * Validates an uploaded certificate/private-key pair:
   *  - both must parse as X509 certificate and PEM private key
   *  - the private key must match the certificate's public key
   * Returns an error message, or null when the pair is valid.
   */
  public static validateCertificatePair(certPem: string, keyPem: string): string | null {
    try {
      const cert = new crypto.X509Certificate(certPem);
      if (Date.now() > Date.parse(cert.validTo)) {
        return `Certificate expired on ${cert.validTo}`;
      }
      if (Date.now() < Date.parse(cert.validFrom)) {
        return `Certificate not yet valid (valid from ${cert.validFrom})`;
      }
      const key = crypto.createPrivateKey(keyPem);
      const publicKey = crypto.createPublicKey(key);
      const certPublicKey = cert.publicKey;
      const keyMatch =
        certPublicKey.export({ type: 'spki', format: 'pem' }) ===
        publicKey.export({ type: 'spki', format: 'pem' });
      if (!keyMatch) {
        return 'Private key does not match the uploaded certificate';
      }
      return null;
    } catch (err: any) {
      return `Invalid certificate or key: ${err.message}`;
    }
  }

  /**
   * Writes a validated certificate pair into the staging vault.
   */
  public static stageCertificate(domain: string, certPem: string, keyPem: string): void {
    const dir = path.join(env.PANEL_STAGING_DIR, 'certs', domain);
    fs.mkdirSync(dir, { recursive: true, mode: 0o750 });
    fs.writeFileSync(path.join(dir, 'cert.pem'), certPem.trim() + '\n', { mode: 0o644 });
    fs.writeFileSync(path.join(dir, 'key.pem'), keyPem.trim() + '\n', { mode: 0o600 });
  }

  /**
   * Checks whether a staged certificate exists for a domain.
   */
  public static hasStagedCertificate(domain: string): boolean {
    const cert = path.join(env.PANEL_STAGING_DIR, 'certs', domain, 'cert.pem');
    const key = path.join(env.PANEL_STAGING_DIR, 'certs', domain, 'key.pem');
    return fs.existsSync(cert) && fs.existsSync(key);
  }

  /**
   * Stages the generated Caddyfile and applies everything through the
   * privileged helper (NOPASSWD sudo). Returns the outcome so the caller can
   * surface it in the API. Never throws — apply failures are reportable state.
   */
  public static stageAndApply(caddyfile: string): { applied: boolean; error: string | null; lastStatus: any } {
    try {
      const stagingDir = env.PANEL_STAGING_DIR;
      fs.mkdirSync(stagingDir, { recursive: true, mode: 0o750 });
      fs.writeFileSync(path.join(stagingDir, 'Caddyfile'), caddyfile, { mode: 0o644 });
    } catch (err: any) {
      return { applied: false, error: `Failed to stage Caddyfile: ${err.message}`, lastStatus: null };
    }

    if (!fs.existsSync(env.PANEL_HELPER_PATH)) {
      return {
        applied: false,
        error:
          'Caddy apply helper not installed on this machine. Run system script 0007 ' +
          '(infrastructure/scripts/system/0007_install_hosting_panel_helper.sh) on the VPS.',
        lastStatus: null,
      };
    }

    try {
      const out = execFileSync('sudo', ['-n', env.PANEL_HELPER_PATH], {
        encoding: 'utf8',
        timeout: 20000,
      });
      return { applied: true, error: null, lastStatus: HostingCaddyService.readApplyStatus(out) };
    } catch (err: any) {
      const stderr = (err.stderr || err.message || '').toString();
      return {
        applied: false,
        error: `Caddy apply failed: ${stderr.split('\n').slice(-3).join(' ').trim()}`,
        lastStatus: HostingCaddyService.readApplyStatus(),
      };
    }
  }

  /**
   * Reads the helper's status file (JSON), falling back to stdout parsing.
   */
  public static readApplyStatus(stdout?: string): any {
    try {
      const statusFile = env.PANEL_STATUS_FILE;
      if (fs.existsSync(statusFile)) {
        const parsed = JSON.parse(fs.readFileSync(statusFile, 'utf8'));
        parsed.filePath = statusFile;
        return parsed;
      }
    } catch {
      // fall through to stdout-based status
    }
    if (stdout && stdout.trim()) {
      try {
        return JSON.parse(stdout.trim());
      } catch {
        return { raw: stdout.trim() };
      }
    }
    return null;
  }
}