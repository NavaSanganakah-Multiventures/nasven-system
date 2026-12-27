/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Sovereign Hosting Panel — Domains Registry Controller
 * Dynamic domain -> internal port routing managed via the Admin Panel.
 * Secured: Superadmin (OWNER) JWT only.
 */

import { Context } from 'hono';
import { db } from '../../core/db/pool';
import { logger, sanitizeLogError } from '../../core/observability/logger';
import { HostingCaddyService, type HostingDomainRow } from './hosting.caddy.service';

export class HostingController {
  /**
   * Lists all registered domains with certificate presence flags.
   */
  public static async listDomains(c: Context) {
    try {
      const res = await db.query(
        `SELECT id, domain, target_port, tls_mode, cert_path, key_path, notes, redirect_to, is_enabled, created_at, updated_at
         FROM hosting_domains ORDER BY domain ASC`
      );
      const domains = res.rows.map((row: any) => ({
        ...row,
        hasCertificate: HostingCaddyService.hasStagedCertificate(row.domain),
      }));
      return c.json({ success: true, data: { total: domains.length, domains } });
    } catch (err) {
      logger.error('hosting.list_domains_failed', { error: sanitizeLogError(err) });
      return c.json(
        { success: false, error: { code: 'LIST_DOMAINS_FAILED', message: 'Domain list could not be loaded.' } },
        500
      );
    }
  }

  /**
   * Adds a new domain routed to an internal loopback port.
   */
  public static async addDomain(c: Context) {
    const body = await c.req.json<Record<string, any>>().catch(() => null);
    const domain = (body?.domain || '').trim().toLowerCase();
    const targetPort = Number(body?.targetPort);
    const notes = (body?.notes || '').trim().slice(0, 500);
    const redirectTo = (body?.redirectTo || '').trim().toLowerCase() || null;

    if (!HostingCaddyService.isValidDomain(domain)) {
      return c.json(
        { success: false, error: { code: 'INVALID_DOMAIN', message: 'Provide a valid domain like app.nasven.com' } },
        400
      );
    }
    if (redirectTo && !HostingCaddyService.isValidDomain(redirectTo)) {
      return c.json(
        { success: false, error: { code: 'INVALID_REDIRECT', message: 'redirectTo must be a valid domain' } },
        400
      );
    }
    if (redirectTo === domain) {
      return c.json(
        { success: false, error: { code: 'INVALID_REDIRECT', message: 'redirectTo cannot be the same as the domain' } },
        400
      );
    }
    if (!Number.isInteger(targetPort) || targetPort < 1 || targetPort > 65535) {
      return c.json(
        { success: false, error: { code: 'INVALID_PORT', message: 'targetPort must be an integer between 1 and 65535' } },
        400
      );
    }

    try {
      const res = await db.query(
        `INSERT INTO hosting_domains (domain, target_port, notes, redirect_to)
         VALUES ($1, $2, $3, $4) RETURNING id, domain, target_port, tls_mode, notes, redirect_to, is_enabled, created_at`,
        [domain, targetPort, notes || null, redirectTo]
      );
      return c.json(
        { success: true, message: 'Domain registered. Upload its Origin certificate, then press Apply.', data: res.rows[0] },
        201
      );
    } catch (err: any) {
      const duplicate = err?.code === '23505';
      if (!duplicate) logger.error('hosting.add_domain_failed', { error: sanitizeLogError(err) });
      return c.json(
        {
          success: false,
          error: {
            code: duplicate ? 'DOMAIN_EXISTS' : 'ADD_DOMAIN_FAILED',
            message: duplicate
              ? 'This domain is already registered.'
              : 'Domain could not be registered.',
          },
        },
        duplicate ? 409 : 500
      );
    }
  }

  /**
   * Updates port, enabled state, tls_mode, or notes of a domain.
   */
  public static async updateDomain(c: Context) {
    const id = c.req.param('id');
    const body = await c.req.json<Record<string, any>>().catch(() => null);

    const updates: string[] = [];
    const params: any[] = [];
    let idx = 1;

    if (body?.targetPort !== undefined) {
      const p = Number(body.targetPort);
      if (!Number.isInteger(p) || p < 1 || p > 65535) {
        return c.json(
          { success: false, error: { code: 'INVALID_PORT', message: 'targetPort must be between 1 and 65535' } },
          400
        );
      }
      updates.push(`target_port = $${idx++}`);
      params.push(p);
    }
    if (body?.isEnabled !== undefined) {
      updates.push(`is_enabled = $${idx++}`);
      params.push(Boolean(body.isEnabled));
    }
    if (body?.tlsMode !== undefined && ['origin', 'auto'].includes(body.tlsMode)) {
      updates.push(`tls_mode = $${idx++}`);
      params.push(body.tlsMode);
    }
    if (body?.notes !== undefined) {
      updates.push(`notes = $${idx++}`);
      params.push(String(body.notes).trim().slice(0, 500) || null);
    }
    if (body?.redirectTo !== undefined) {
      const redirectVal = String(body.redirectTo || '').trim().toLowerCase() || null;
      if (redirectVal && !HostingCaddyService.isValidDomain(redirectVal)) {
        return c.json(
          { success: false, error: { code: 'INVALID_REDIRECT', message: 'redirectTo must be a valid domain' } },
          400
        );
      }
      updates.push(`redirect_to = $${idx++}`);
      params.push(redirectVal);
    }

    if (updates.length === 0) {
      return c.json({ success: false, error: { code: 'NOTHING_TO_UPDATE', message: 'No valid fields provided' } }, 400);
    }

    updates.push('updated_at = CURRENT_TIMESTAMP');
    params.push(id);

    try {
      const res = await db.query(
        `UPDATE hosting_domains SET ${updates.join(', ')} WHERE id = $${idx} RETURNING id, domain, target_port, tls_mode, notes, redirect_to, is_enabled, updated_at`,
        params
      );
      if (res.rowCount === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Domain not found' } }, 404);
      }
      return c.json({ success: true, message: 'Domain updated. Press Apply to sync Caddy.', data: res.rows[0] });
    } catch (err) {
      logger.error('hosting.update_domain_failed', { error: sanitizeLogError(err) });
      return c.json(
        { success: false, error: { code: 'UPDATE_DOMAIN_FAILED', message: 'Domain could not be updated.' } },
        500
      );
    }
  }

  /**
   * Removes a domain from the registry.
   */
  public static async deleteDomain(c: Context) {
    const id = c.req.param('id');
    try {
      const res = await db.query('DELETE FROM hosting_domains WHERE id = $1 RETURNING domain', [id]);
      if (res.rowCount === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Domain not found' } }, 404);
      }
      return c.json({ success: true, message: `Domain ${res.rows[0].domain} removed. Press Apply to sync Caddy.` });
    } catch (err) {
      logger.error('hosting.delete_domain_failed', { error: sanitizeLogError(err) });
      return c.json(
        { success: false, error: { code: 'DELETE_DOMAIN_FAILED', message: 'Domain could not be removed.' } },
        500
      );
    }
  }

  /**
   * Previews the Caddyfile that the panel would generate (no side effects).
   */
  public static async previewCaddyfile(c: Context) {
    try {
      const res = await db.query<HostingDomainRow>('SELECT * FROM hosting_domains ORDER BY domain ASC');
      const caddyfile = HostingCaddyService.generateCaddyfile(res.rows);
      return c.json({ success: true, data: { caddyfile } });
    } catch (err) {
      logger.error('hosting.preview_caddyfile_failed', { error: sanitizeLogError(err) });
      return c.json(
        { success: false, error: { code: 'PREVIEW_FAILED', message: 'Caddyfile preview could not be generated.' } },
        500
      );
    }
  }
}