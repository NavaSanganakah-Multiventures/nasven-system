/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Institutional Enrollment Policy & Domain Rules Service
 * Enforces statutory regular schooling single-enrollment rules (TC requirement)
 * while allowing unrestricted commercial business organization ownership.
 * Rule 12 compliant: Sub-250 lines modular service.
 */

import { db } from '../../core/db/pool';

export interface InstitutionalRules {
  enforce_single_school_enrollment: boolean;
  max_concurrent_institute_enrollments: number;
  allow_concurrent_coaching: boolean;
}

export interface EnrollmentEligibilityResult {
  allowed: boolean;
  reason?: string;
  existingSchoolName?: string;
  existingOrgId?: string;
  enforcedLimit?: number;
  currentEnrollmentsCount?: number;
}

const DEFAULT_INSTITUTIONAL_RULES: InstitutionalRules = {
  enforce_single_school_enrollment: true,
  max_concurrent_institute_enrollments: 1,
  allow_concurrent_coaching: true,
};

export class InstitutionalPolicyService {
  /**
   * Evaluates if a user is legally & policy-wise eligible to be admitted/enrolled
   * as a regular student in the target educational organization.
   * Educational organizations (SCHOOL, GURUKUL, COLLEGE) enforce limits by default.
   * Commercial and business organizations (BUSINESS, ENTERPRISE) are NEVER restricted.
   */
  public static async checkEnrollmentEligibility(
    userId: string,
    targetOrgId: string
  ): Promise<EnrollmentEligibilityResult> {
    const targetOrgRes = await db.query(
      'SELECT id, name, org_type, module_settings FROM organizations WHERE id = $1',
      [targetOrgId]
    );

    if (targetOrgRes.rows.length === 0) {
      return { allowed: false, reason: 'लक्ष्य संस्था उपलब्ध नहीं है।' };
    }

    const targetOrg = targetOrgRes.rows[0];
    const isEducational = ['SCHOOL', 'GURUKUL', 'COLLEGE'].includes(targetOrg.org_type);

    // Commercial businesses or non-educational institutes are never restricted
    if (!isEducational) {
      return { allowed: true };
    }

    // Resolve target institute's policy (Default: ON with limit = 1)
    const settings = targetOrg.module_settings || {};
    const rules: InstitutionalRules = {
      ...DEFAULT_INSTITUTIONAL_RULES,
      ...(settings.institutional_rules || {}),
    };

    if (!rules.enforce_single_school_enrollment) {
      return { allowed: true };
    }

    const limit = rules.max_concurrent_institute_enrollments || 1;

    // 1. Check active STUDENT memberships in other educational institutes
    const activeMembersRes = await db.query(
      `SELECT om.org_id, o.name AS school_name
       FROM organization_members om
       JOIN organizations o ON o.id = om.org_id AND o.is_active = TRUE
       WHERE om.user_id = $1
         AND om.is_active = TRUE
         AND om.role = 'STUDENT'
         AND o.org_type IN ('SCHOOL', 'GURUKUL', 'COLLEGE')
         AND om.org_id != $2`,
      [userId, targetOrgId]
    );

    // 2. Check statutory scholar register for STUDYING status in other institutes
    const activeScholarsRes = await db.query(
      `SELECT s.org_id, o.name AS school_name
       FROM lms_scholar_register s
       JOIN organizations o ON o.id::text = s.org_id::text AND o.is_active = TRUE
       WHERE s.student_id = $1
         AND s.status = 'STUDYING'
         AND s.org_id != $2`,
      [userId, targetOrgId]
    );

    const existingSchoolsMap = new Map<string, string>();
    for (const r of activeMembersRes.rows) {
      existingSchoolsMap.set(r.org_id, r.school_name);
    }
    for (const r of activeScholarsRes.rows) {
      existingSchoolsMap.set(r.org_id, r.school_name);
    }

    const activeCount = existingSchoolsMap.size;
    if (activeCount >= limit) {
      const [firstOrgId, firstSchoolName] = Array.from(existingSchoolsMap.entries())[0];
      return {
        allowed: false,
        reason: `छात्र पहले से '${firstSchoolName}' में नियमित रूप से अध्ययनरत है। नए विद्यालय में नियमित प्रवेश हेतु पूर्व विद्यालय से स्थानांतरण प्रमाण पत्र (TC) अथवा विमुक्ति आवश्यक है।`,
        existingSchoolName: firstSchoolName,
        existingOrgId: firstOrgId,
        enforcedLimit: limit,
        currentEnrollmentsCount: activeCount,
      };
    }

    return { allowed: true, currentEnrollmentsCount: activeCount, enforcedLimit: limit };
  }

  /**
   * Retrieves the institutional policy configuration for a given organization.
   */
  public static async getInstitutionalRules(orgId: string): Promise<InstitutionalRules> {
    const res = await db.query(
      'SELECT org_type, module_settings FROM organizations WHERE id = $1',
      [orgId]
    );
    if (res.rows.length === 0) return DEFAULT_INSTITUTIONAL_RULES;
    const settings = res.rows[0].module_settings || {};
    return {
      ...DEFAULT_INSTITUTIONAL_RULES,
      ...(settings.institutional_rules || {}),
    };
  }

  /**
   * Updates institutional rules (accessible by Org OWNER or ADMIN).
   */
  public static async updateInstitutionalRules(
    orgId: string,
    rules: Partial<InstitutionalRules>
  ): Promise<InstitutionalRules> {
    const current = await this.getInstitutionalRules(orgId);
    const updated: InstitutionalRules = { ...current, ...rules };

    await db.query(
      `UPDATE organizations
       SET module_settings = jsonb_set(
         COALESCE(module_settings, '{}'::jsonb),
         '{institutional_rules}',
         $1::jsonb,
         true
       ),
       updated_at = CURRENT_TIMESTAMP
       WHERE id = $2`,
      [JSON.stringify(updated), orgId]
    );

    return updated;
  }
}

