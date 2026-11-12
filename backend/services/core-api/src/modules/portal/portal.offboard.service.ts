/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal — Offboarding & Cryptographic Shredding (Rule 16 §4)
 *
 * Irreversible teardown of client third-party access:
 *  - Overwrites credential ciphertext with cryptographically random garbage
 *  - Sets connection status to REVOKED
 *  - Archives client projects (status: REVOKED)
 *  - Writes final immutable audit record
 *  - Strictly HUMAN-ONLY (forbidden to AI agents at all autonomy levels)
 */

import crypto from 'node:crypto';
import { db } from '../../core/db/pool';
import { isUuid } from './portal.types';
import { PortalAuditService } from './portal.audit.service';

export interface OffboardResult {
  success: boolean;
  orgId: string;
  shreddedConnectionsCount: number;
  revokedProjectsCount: number;
  offboardedAt: string;
}

export class PortalOffboardService {
  /**
   * Irreversibly offboards a client by shredding credentials and severing integrations.
   * Strictly human-only (Rule 16 §4.2).
   */
  public static async offboardClient(
    orgId: string,
    actor: string,
    actorType: 'HUMAN' | 'AGENT',
    confirmationText: string
  ): Promise<OffboardResult> {
    if (actorType !== 'HUMAN') {
      throw new Error('[PORTAL-OFFBOARD] Offboarding is strictly human-only (Rule 16 §4.2)');
    }

    if (!isUuid(orgId)) {
      throw new Error('[PORTAL-OFFBOARD] Invalid orgId format');
    }

    if (confirmationText !== 'CONFIRM_SHRED_AND_OFFBOARD') {
      throw new Error(
        "[PORTAL-OFFBOARD] Explicit confirmation phrase 'CONFIRM_SHRED_AND_OFFBOARD' required"
      );
    }

    // Check organization existence
    const orgCheck = await db.query(
      `SELECT id, name FROM organizations WHERE id = $1`,
      [orgId]
    );
    if (!orgCheck.rows.length) {
      throw new Error('[PORTAL-OFFBOARD] Organization not found');
    }
    const orgName = orgCheck.rows[0].name;

    // 1. Fetch active connections to shred
    const conns = await db.query(
      `SELECT id FROM portal_connections WHERE org_id = $1 AND status != 'REVOKED'`,
      [orgId]
    );

    let shreddedCount = 0;
    for (const conn of conns.rows) {
      // Overwrite ciphertext with 64 random bytes + random IV before marking REVOKED
      const randomGarbage = crypto.randomBytes(64).toString('base64');
      const randomIv = crypto.randomBytes(12);

      await db.query(
        `UPDATE portal_connections
         SET secret_ciphertext = $1, secret_iv = $2, status = 'REVOKED', updated_at = CURRENT_TIMESTAMP
         WHERE id = $3`,
        [randomGarbage, randomIv, conn.id]
      );
      shreddedCount++;
    }

    // 2. Revoke all projects for this organization
    const projUpdate = await db.query(
      `UPDATE portal_projects
       SET status = 'REVOKED'
       WHERE org_id = $1 AND status != 'REVOKED'
       RETURNING id`,
      [orgId]
    );
    const revokedProjectsCount = projUpdate.rows.length;

    const offboardedAt = new Date().toISOString();

    // 3. Record immutable audit record
    await PortalAuditService.record({
      orgId,
      actor,
      actorType: 'HUMAN',
      action: 'PORTAL_CLIENT_OFFBOARDED',
      target: `client:${orgId}`,
      meta: {
        orgName,
        shreddedConnectionsCount: shreddedCount,
        revokedProjectsCount,
        offboardedAt,
      },
    });

    return {
      success: true,
      orgId,
      shreddedConnectionsCount: shreddedCount,
      revokedProjectsCount,
      offboardedAt,
    };
  }
}
