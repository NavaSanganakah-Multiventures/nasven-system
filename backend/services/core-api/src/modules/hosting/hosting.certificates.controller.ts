/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Sovereign Hosting Panel — Certificate & Apply Controller
 * Upload Cloudflare Origin CA certificate/key pairs per domain and sync Caddy.
 * Secured: Superadmin (OWNER) JWT only.
 */

import { Context } from 'hono';
import fs from 'node:fs';
import { db } from '../../core/db/pool';
import { env } from '../../core/config/env';
import { logger, sanitizeLogError } from '../../core/observability/logger';
import { HostingCaddyService, type HostingDomainRow } from './hosting.caddy.service';

const CERT_ETC_DIR = '/etc/ssl/nasven';

export class HostingCertificatesController {
  /**
   * Uploads and validates an Origin CA certificate + private key for a domain.
   */
  public static async uploadCertificate(c: Context) {
    const id = c.req.param('id');
    const body = await c.req.json<Record<string, any>>().catch(() => null);
    const certPem = typeof body?.certPem === 'string' ? body.certPem.trim() : '';
    const keyPem = typeof body?.keyPem === 'string' ? body.keyPem.trim() : '';

    if (!certPem.includes('BEGIN CERTIFICATE') || !keyPem.includes('BEGIN')) {
      return c.json(
        {
          success: false,
          error: {
            code: 'INVALID_PEM',
            message: 'Provide certPem (BEGIN CERTIFICATE) and keyPem (BEGIN ... PRIVATE KEY)',
          },
        },
        400
      );
    }

    // Lookup the domain first so we can store canonical paths
    let row: any;
    try {
      const res = await db.query('SELECT id, domain FROM hosting_domains WHERE id = $1', [id]);
      row = res.rows[0];
    } catch (err) {
      logger.error('hosting.certificate_lookup_failed', { error: sanitizeLogError(err) });
      return c.json(
        { success: false, error: { code: 'LOOKUP_FAILED', message: 'Domain lookup failed.' } },
        500
      );
    }
    if (!row) {
      return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Domain not found' } }, 404);
    }

    // Cryptographic validation: expiry, key-match, parseability
    const validationError = HostingCaddyService.validateCertificatePair(certPem, keyPem);
    if (validationError) {
      return c.json(
        { success: false, error: { code: 'CERT_INVALID', message: validationError } },
        400
      );
    }

    try {
      HostingCaddyService.stageCertificate(row.domain, certPem, keyPem);
      const certPath = `${CERT_ETC_DIR}/${row.domain}/cert.pem`;
      const keyPath = `${CERT_ETC_DIR}/${row.domain}/key.pem`;
      await db.query(
        `UPDATE hosting_domains SET cert_path = $1, key_path = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $3`,
        [certPath, keyPath, row.id]
      );
      return c.json({
        success: true,
        message: `Certificate for ${row.domain} validated and staged. Press Apply to install into ${CERT_ETC_DIR}.`,
        data: { domain: row.domain, certPath, keyPath },
      });
    } catch (err) {
      logger.error('hosting.certificate_stage_failed', { error: sanitizeLogError(err) });
      return c.json(
        { success: false, error: { code: 'STAGE_FAILED', message: 'Certificate could not be staged.' } },
        500
      );
    }
  }

  /**
   * Regenerates the Caddyfile from the registry and applies it via the
   * privileged helper (copies Caddyfile + certificates, validates, reloads).
   */
  public static async applyConfiguration(c: Context) {
    try {
      const res = await db.query<HostingDomainRow>('SELECT * FROM hosting_domains ORDER BY domain ASC');
      const domains = res.rows;

      const missingCerts = domains.filter(
        (d) => d.is_enabled && !HostingCaddyService.hasStagedCertificate(d.domain)
      );
      if (missingCerts.length > 0) {
        return c.json(
          {
            success: false,
            error: {
              code: 'CERTIFICATES_MISSING',
              message:
                'Upload Origin certificates for: ' +
                missingCerts.map((d) => d.domain).join(', '),
            },
            data: { missingCertificates: missingCerts.map((d) => d.domain) },
          },
          400
        );
      }

      const caddyfile = HostingCaddyService.generateCaddyfile(domains);
      const outcome = HostingCaddyService.stageAndApply(caddyfile);

      return c.json({
        success: outcome.applied,
        message: outcome.applied
          ? 'Caddy configuration applied and reloaded successfully.'
          : 'Caddy apply could not complete.',
        data: {
          applied: outcome.applied,
          error: outcome.error,
          lastStatus: outcome.lastStatus,
        },
        caddyfile,
      });
    } catch (err) {
      logger.error('hosting.caddy_apply_failed', { error: sanitizeLogError(err) });
      return c.json(
        { success: false, error: { code: 'APPLY_FAILED', message: 'Caddy configuration could not be applied.' } },
        500
      );
    }
  }

  /**
   * Panel status: domain count, staged certificates, last apply result.
   */
  public static async getStatus(c: Context) {
    try {
      const res = await db.query<HostingDomainRow>('SELECT * FROM hosting_domains ORDER BY domain ASC');
      const domains = res.rows;
      const withCerts = domains.filter((d) =>
        HostingCaddyService.hasStagedCertificate(d.domain)
      );
      const lastStatus = HostingCaddyService.readApplyStatus();

      return c.json({
        success: true,
        data: {
          totalDomains: domains.length,
          enabledDomains: domains.filter((d) => d.is_enabled).length,
          domainsWithCertificates: withCerts.length,
          helperInstalled: fs.existsSync(env.PANEL_HELPER_PATH),
          lastStatus,
        },
      });
    } catch (err) {
      logger.error('hosting.panel_status_failed', { error: sanitizeLogError(err) });
      return c.json(
        { success: false, error: { code: 'STATUS_FAILED', message: 'Panel status could not be read.' } },
        500
      );
    }
  }
}