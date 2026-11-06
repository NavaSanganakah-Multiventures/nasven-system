/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Organization Modules Service — Sovereign Cross-Module Mesh (Rule 09)
 * Manages enabled modules (LMS, Books, CRM, Astrology, Desk, Yagya) per organization.
 * Rule 12 compliant: Sub-250 lines modular service.
 */

import { db } from '../../core/db/pool';

export const VALID_MODULES = ['lms', 'books', 'crm', 'astrology', 'desk', 'yagya'] as const;
export type ValidModule = typeof VALID_MODULES[number];

export interface OrgModulesConfig {
  orgId: string;
  orgName: string;
  orgType: string;
  enabledModules: ValidModule[];
  moduleSettings: Record<string, any>;
}

export class OrgModulesService {
  /**
   * Retrieves active modules and settings for the given organization.
   */
  public static async getOrgModules(orgId: string): Promise<OrgModulesConfig> {
    const res = await db.query(
      `SELECT id, name, org_type, module_settings
       FROM organizations
       WHERE id = $1 AND is_active = TRUE`,
      [orgId]
    );

    if (res.rows.length === 0) {
      throw new Error('Organization not found or inactive');
    }

    const org = res.rows[0];
    const settings = org.module_settings || {};
    let enabled = settings.enabled_modules as ValidModule[] | undefined;

    if (!Array.isArray(enabled) || enabled.length === 0) {
      // Fallback default according to org_type
      if (['GURUKUL', 'SCHOOL', 'COLLEGE'].includes(org.org_type)) {
        enabled = ['lms', 'books', 'desk'];
      } else if (org.org_type === 'BUSINESS') {
        enabled = ['books', 'crm', 'desk'];
      } else {
        enabled = ['lms', 'books', 'crm', 'astrology', 'desk', 'yagya'];
      }
    }

    return {
      orgId: org.id,
      orgName: org.name,
      orgType: org.org_type,
      enabledModules: enabled,
      moduleSettings: settings,
    };
  }

  /**
   * Updates enabled modules for the organization (restricted to OWNER/ADMIN).
   */
  public static async updateOrgModules(
    orgId: string,
    modules: string[]
  ): Promise<OrgModulesConfig> {
    // Validate modules array
    const sanitized = modules
      .map((m) => m.toLowerCase().trim())
      .filter((m): m is ValidModule => VALID_MODULES.includes(m as ValidModule));

    if (sanitized.length === 0) {
      throw new Error('At least one valid module must be enabled');
    }

    const uniqueModules = Array.from(new Set(sanitized));

    const res = await db.query(
      `UPDATE organizations
       SET module_settings = jsonb_set(
         COALESCE(module_settings, '{}'::jsonb),
         '{enabled_modules}',
         $1::jsonb,
         true
       ),
       updated_at = CURRENT_TIMESTAMP
       WHERE id = $2 AND is_active = TRUE
       RETURNING id, name, org_type, module_settings`,
      [JSON.stringify(uniqueModules), orgId]
    );

    if (res.rows.length === 0) {
      throw new Error('Organization not found or inactive');
    }

    const org = res.rows[0];
    return {
      orgId: org.id,
      orgName: org.name,
      orgType: org.org_type,
      enabledModules: uniqueModules,
      moduleSettings: org.module_settings || {},
    };
  }
}

