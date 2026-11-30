/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Centralized Security Audit & Threat Monitoring Engine
 * Tracks logins, 2FA challenges, credential changes, and detects anomalous IPs.
 * Sub-250 Lines Modular Architecture (Rule 12 compliant)
 */

import { db } from '../../core/db/pool';
import { MailerService } from '../../core/email/mailer.service';
import { logger, maskEmail, maskIp, sanitizeLogError } from '../../core/observability/logger';
import { SessionService } from './session.service';

export interface SecurityEventParams {
  userId?: string;
  orgId?: string;
  email: string;
  eventType: string; // 'LOGIN_SUCCESS' | 'LOGIN_FAILED' | '2FA_CHALLENGE' | '2FA_VERIFIED' | '2FA_FAILED' | 'SESSION_REVOKED' | 'RATE_LIMIT_LOCKOUT' | 'PASSWORD_CHANGED' | '2FA_ENABLED' | '2FA_DISABLED'
  severity?: 'INFO' | 'WARNING' | 'CRITICAL';
  ipAddress?: string;
  userAgent?: string;
  deviceSummary?: string;
  metadata?: Record<string, any>;
}

export class SecurityAuditService {
  /**
   * Asynchronously records a security event into the immutable audit trail.
   */
  public static async recordEvent(params: SecurityEventParams): Promise<void> {
    try {
      const device = params.deviceSummary || SessionService.parseDeviceSummary(params.userAgent);
      const severity = params.severity || (params.eventType.includes('FAIL') || params.eventType.includes('LOCKOUT') ? 'WARNING' : 'INFO');

      await db.query(
        `INSERT INTO security_audit_logs
         (org_id, user_id, email, event_type, severity, ip_address, user_agent, device_summary, metadata)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          params.orgId || null,
          params.userId || null,
          params.email.toLowerCase().trim(),
          params.eventType,
          severity,
          params.ipAddress || null,
          params.userAgent || null,
          device,
          JSON.stringify(params.metadata || {}),
        ]
      );

      // Trigger New Device / Anomalous IP Security Alert
      if ((params.eventType === 'LOGIN_SUCCESS' || params.eventType === '2FA_VERIFIED') && params.ipAddress) {
        this.checkAndDispatchNewDeviceAlert(params.email, params.ipAddress, device).catch((err) => {
          logger.warn('security.new_device_alert_failed', { error: sanitizeLogError(err) });
        });
      }
    } catch (err: any) {
      logger.error('security.audit_record_failed', { event_type: params.eventType, error: sanitizeLogError(err) });
    }
  }

  /**
   * Detects if an IP address has ever been seen before for this account.
   */
  private static async checkAndDispatchNewDeviceAlert(email: string, ipAddress: string, device: string): Promise<void> {
    const priorCountRes = await db.query(
      `SELECT COUNT(*)::int as count FROM security_audit_logs
       WHERE email = $1 AND event_type IN ('LOGIN_SUCCESS', '2FA_VERIFIED')`,
      [email]
    );

    const totalLogins = priorCountRes.rows[0]?.count || 0;
    // Only alert if the user already has prior logins and this IP was not seen before
    if (totalLogins > 1) {
      const ipSeenRes = await db.query(
        `SELECT id FROM security_audit_logs
         WHERE email = $1 AND ip_address = $2 AND event_type IN ('LOGIN_SUCCESS', '2FA_VERIFIED')
         LIMIT 2`,
        [email, ipAddress]
      );

      // If this IP has only been logged once (the current event just recorded)
      if (ipSeenRes.rows.length <= 1) {
        logger.info('security.new_ip_detected', {
          email: maskEmail(email),
          ip: maskIp(ipAddress),
          device,
        });
        await MailerService.sendSecurityAlertEmail(email, 'नए उपकरण से लॉगिन (New Login Detected)', {
          ipAddress,
          device,
          time: new Date().toLocaleString('hi-IN'),
        });
      }
    }
  }

  /**
   * Retrieves paginated security audit trail for a user or superadmin.
   */
  public static async listLogs(options: {
    userId?: string;
    email?: string;
    isSuperadmin?: boolean;
    limit?: number;
    offset?: number;
  }) {
    const limit = Math.min(options.limit || 50, 100);
    const offset = options.offset || 0;

    let query: string;
    let params: any[];

    if (options.isSuperadmin && !options.userId) {
      query = `SELECT * FROM security_audit_logs ORDER BY created_at DESC LIMIT $1 OFFSET $2`;
      params = [limit, offset];
    } else {
      query = `SELECT * FROM security_audit_logs WHERE user_id = $1 OR email = $2 ORDER BY created_at DESC LIMIT $3 OFFSET $4`;
      params = [options.userId || null, (options.email || '').toLowerCase().trim(), limit, offset];
    }

    const res = await db.query(query, params);
    return res.rows.map((row) => ({
      id: row.id,
      orgId: row.org_id,
      userId: row.user_id,
      email: row.email,
      eventType: row.event_type,
      severity: row.severity,
      ipAddress: row.ip_address || '127.0.0.1',
      deviceSummary: row.device_summary || 'Unknown Device',
      metadata: row.metadata || {},
      createdAt: row.created_at,
    }));
  }
}
