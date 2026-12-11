/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Vastu Shastra Spatial Intelligence Service (Rule 12.3)
 * Workplace Spatial Mapping & Cross-Module Energy Remediation
 * Rule 12 compliant: Sub-250 lines modular service.
 */

import { db } from '../../core/db/pool';
import { localDateString } from '../../core/time/org-clock';
import type {
  CreateVastuZoneInput,
  VastuDirection,
  VastuElement,
  VastuZoneRecord,
} from './vedic-os.types';

export class VastuService {
  private static readonly DIRECTION_ELEMENTS: Record<VastuDirection, VastuElement> = {
    ISHANYA: 'WATER',
    PURVA: 'AIR',
    AGNEYA: 'FIRE',
    DAKSHIN: 'FIRE',
    NAIRRITYA: 'EARTH',
    PASHCHIM: 'AIR',
    VAYAVYA: 'AIR',
    UTTAR: 'WATER',
    BRAHMASTHAN: 'ETHER',
  };

  public static async listZones(orgId: string): Promise<VastuZoneRecord[]> {
    const res = await db.query(
      `SELECT * FROM organization_vastu_zones WHERE org_id = $1 ORDER BY created_at ASC LIMIT 200`,
      [orgId]
    );
    return res.rows;
  }

  public static async createZone(
    orgId: string,
    input: CreateVastuZoneInput
  ): Promise<VastuZoneRecord> {
    const element = input.element || this.DIRECTION_ELEMENTS[input.direction] || 'ETHER';

    const res = await db.query(
      `INSERT INTO organization_vastu_zones (
        org_id, name, direction, element, primary_activity, occupants_count, remediation_notes
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *`,
      [
        orgId,
        input.name.trim(),
        input.direction,
        element,
        input.primaryActivity.trim(),
        input.occupantsCount || 0,
        input.remediationNotes || null,
      ]
    );

    return res.rows[0] as VastuZoneRecord;
  }

  /**
   * Cross-analyzes Vedic consultation activity against workplace spatial zones.
   *
   * Phase D1: this used to read the retiring `books_invoices` and `desk_tickets`
   * tables. It now reads only `astrology_appointments`, so Vedic OS is fully
   * decoupled from the non-Vedic Books/Desk modules. The response keys are kept
   * for API compatibility with the existing admin dashboard.
   */
  public static async getCrossModuleAnalytics(orgId: string): Promise<{
    zonesCount: number;
    financialAura: { totalRevenue: number; unpaidInvoices: number; cashFlowState: string };
    stressIndex: { openTickets: number; criticalTickets: number; workplaceState: string };
    remediations: Array<{ direction: string; element: string; insight: string; priority: string }>;
  }> {
    // 1. Fetch Zones
    const zones = await this.listZones(orgId);

    // 2. Fetch Vedic consultation metrics (fee_paise is stored in paise).
    // `astrology_appointments` has no soft-delete column, so every row counts.
    // `preferred_date` is ISO-8601 text; comparing it with today's ISO text in
    // the organization clock (default Asia/Kolkata) is calendar-correct and
    // cannot throw on a malformed value because no date cast is performed.
    const orgTodayIso = localDateString(new Date());
    const apptRes = await db.query(
      `SELECT
         COALESCE(SUM(fee_paise) FILTER (WHERE payment_status = 'PAID'), 0) AS paid_fees_paise,
         COUNT(*) FILTER (WHERE payment_status = 'PENDING') AS pending_payments,
         COALESCE(SUM(fee_paise) FILTER (WHERE payment_status = 'PENDING'), 0) AS pending_fees_paise,
         COUNT(*) FILTER (WHERE status = 'PENDING') AS pending_appointments,
         COUNT(*) FILTER (
           WHERE status = 'PENDING' AND preferred_date <= $2
         ) AS urgent_appointments
       FROM astrology_appointments
       WHERE org_id = $1`,
      [orgId, orgTodayIso]
    );
    const apptData = apptRes.rows[0];
    const paidRevenue = Number(apptData?.paid_fees_paise || 0) / 100;
    const pendingPayments = Number(apptData?.pending_payments || 0);
    const pendingAmount = Number(apptData?.pending_fees_paise || 0) / 100;
    const pendingAppointments = Number(apptData?.pending_appointments || 0);
    const urgentAppointments = Number(apptData?.urgent_appointments || 0);

    // 3. Synthesize Vastu Insights & Energy Remediation
    const remediations: Array<{ direction: string; element: string; insight: string; priority: string }> = [];

    // Agneya (SE - Fire) analysis for cash-flow
    if (pendingAmount > 0) {
      remediations.push({
        direction: 'AGNEYA (South-East)',
        element: 'FIRE (अग्नि)',
        insight: `Pending consultation payments of ₹${pendingAmount.toLocaleString()} detected. Activate the South-East quadrant with red/gold warm lighting and ensure no heavy stagnant storage obstructs this cash energy node.`,
        priority: pendingAmount > 50000 ? 'HIGH' : 'MEDIUM',
      });
    }

    // Vayavya (NW - Air) & Nairritya (SW - Earth) analysis for scheduling stress
    if (urgentAppointments > 0 || pendingAppointments > 5) {
      remediations.push({
        direction: 'VAYAVYA (North-West) & NAIRRITYA (South-West)',
        element: 'AIR (वायु) & EARTH (पृथ्वी)',
        insight: `${urgentAppointments} consultations are due today or overdue. Consultation teams in the North-West quadrant require copper or earthen grounding elements to stabilize agitation and reduce scheduling pressure.`,
        priority: urgentAppointments > 2 ? 'HIGH' : 'MEDIUM',
      });
    }

    // Ishanya (NE - Water) baseline
    remediations.push({
      direction: 'ISHANYA (North-East)',
      element: 'WATER (जल)',
      insight: 'Maintain maximum openness, natural light, and clean water element in the North-East zone for executive clarity and wisdom (Sattva).',
      priority: 'INFORMATIONAL',
    });

    return {
      zonesCount: zones.length,
      financialAura: {
        totalRevenue: paidRevenue,
        unpaidInvoices: pendingPayments,
        cashFlowState: pendingAmount > 100000 ? 'RESTRICTED_CASH_VELOCITY' : 'HARMONIOUS_FLOW',
      },
      stressIndex: {
        openTickets: pendingAppointments,
        criticalTickets: urgentAppointments,
        workplaceState: urgentAppointments > 3 ? 'HIGH_AGITATION_RAJAS' : 'STABLE_SATTVA',
      },
      remediations,
    };
  }
}

