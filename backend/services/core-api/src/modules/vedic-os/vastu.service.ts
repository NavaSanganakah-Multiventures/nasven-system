/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Vastu Shastra Spatial Intelligence Service (Rule 12.3)
 * Workplace Spatial Mapping & Cross-Module Energy Remediation
 * Rule 12 compliant: Sub-250 lines modular service.
 */

import { db } from '../../core/db/pool';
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
      `SELECT * FROM organization_vastu_zones WHERE org_id = $1 ORDER BY created_at ASC`,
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
   * Cross-analyzes Books financials & Desk tickets against workplace spatial zones.
   */
  public static async getCrossModuleAnalytics(orgId: string): Promise<{
    zonesCount: number;
    financialAura: { totalRevenue: number; unpaidInvoices: number; cashFlowState: string };
    stressIndex: { openTickets: number; criticalTickets: number; workplaceState: string };
    remediations: Array<{ direction: string; element: string; insight: string; priority: string }>;
  }> {
    // 1. Fetch Zones
    const zones = await this.listZones(orgId);

    // 2. Fetch Books Financial Metrics (Zero-Copy In-DB Mesh)
    const booksRes = await db.query(
      `SELECT
         COALESCE(SUM(total_amount), 0) AS total_revenue,
         COUNT(*) FILTER (WHERE status = 'ISSUED') AS unpaid_count,
         COALESCE(SUM(total_amount) FILTER (WHERE status = 'ISSUED'), 0) AS unpaid_amount
       FROM books_invoices
       WHERE org_id = $1 AND is_deleted = FALSE`,
      [orgId]
    );
    const booksData = booksRes.rows[0];
    const unpaidAmount = Number(booksData?.unpaid_amount || 0);

    // 3. Fetch Desk Support Metrics
    const deskRes = await db.query(
      `SELECT
         COUNT(*) FILTER (WHERE status = 'OPEN') AS open_count,
         COUNT(*) FILTER (WHERE priority = 'HIGH' OR priority = 'URGENT') AS critical_count
       FROM desk_tickets
       WHERE org_id = $1`,
      [orgId]
    );
    const deskData = deskRes.rows[0];
    const openTickets = Number(deskData?.open_count || 0);
    const criticalTickets = Number(deskData?.critical_count || 0);

    // 4. Synthesize Vastu Insights & Energy Remediation
    const remediations: Array<{ direction: string; element: string; insight: string; priority: string }> = [];

    // Agneya (SE - Fire) analysis for cash-flow
    if (unpaidAmount > 0) {
      remediations.push({
        direction: 'AGNEYA (South-East)',
        element: 'FIRE (अग्नि)',
        insight: `Unpaid receivables of ₹${unpaidAmount.toLocaleString()} detected. Activate the South-East quadrant with red/gold warm lighting and ensure no heavy stagnant storage obstructs this cash energy node.`,
        priority: unpaidAmount > 50000 ? 'HIGH' : 'MEDIUM',
      });
    }

    // Vayavya (NW - Air) & Nairritya (SW - Earth) analysis for employee stress
    if (criticalTickets > 0 || openTickets > 5) {
      remediations.push({
        direction: 'VAYAVYA (North-West) & NAIRRITYA (South-West)',
        element: 'AIR (वायु) & EARTH (पृथ्वी)',
        insight: `${criticalTickets} critical support tickets active. Support teams in the North-West quadrant require copper or earthen grounding elements to stabilize agitation and reduce escalation frequency.`,
        priority: criticalTickets > 2 ? 'HIGH' : 'MEDIUM',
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
        totalRevenue: Number(booksData?.total_revenue || 0),
        unpaidInvoices: Number(booksData?.unpaid_count || 0),
        cashFlowState: unpaidAmount > 100000 ? 'RESTRICTED_CASH_VELOCITY' : 'HARMONIOUS_FLOW',
      },
      stressIndex: {
        openTickets,
        criticalTickets,
        workplaceState: criticalTickets > 3 ? 'HIGH_AGITATION_RAJAS' : 'STABLE_SATTVA',
      },
      remediations,
    };
  }
}

