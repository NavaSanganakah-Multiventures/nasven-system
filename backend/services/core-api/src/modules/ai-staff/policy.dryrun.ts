/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * AI Staff — Dry-run preview
 *
 * "Bhejne se pehle dikhao ki kya hoga." This is the trust feature: the owner
 * sees how many people a policy would touch today, the total amount involved
 * and a handful of real names — before the policy is saved as ACTIVE.
 *
 * Every query is org-scoped from the caller's context, never from the policy.
 */

import { db } from '../../core/db/pool';
import type { AgentPolicy } from './ai-staff.types';

export interface DryRunSample {
  label: string;
  detail: string;
}

export interface DryRunPreview {
  supported: boolean;
  tool: string;
  affected: number;
  totalAmountPaise: number;
  samples: DryRunSample[];
  note?: string;
}

const MAX_SCAN = 200;
const SAMPLE_SIZE = 5;

const toPaise = (rupees: number): number => Math.round(Number(rupees || 0) * 100);

const conditionValue = (policy: AgentPolicy): number => {
  const condition = policy.condition;
  if (!condition || condition.field !== 'outstanding_amount') return 0;
  const value = Number(condition.value);
  return Number.isFinite(value) && value > 0 ? value : 0;
};

/** Overdue invoices (Books ledger) — used by fee and invoice reminders. */
const previewOverdueInvoices = async (
  orgId: string,
  policy: AgentPolicy
): Promise<DryRunPreview> => {
  const minAmount = conditionValue(policy);
  const res = await db.query(
    `SELECT invoice_number, customer_name, (total_amount - paid_amount) AS outstanding
       FROM books_invoices
      WHERE org_id = $1
        AND is_deleted = FALSE
        AND status IN ('ISSUED', 'PARTIALLY_PAID')
        AND (total_amount - paid_amount) > $2
      ORDER BY outstanding DESC
      LIMIT ${MAX_SCAN}`,
    [orgId, minAmount]
  );

  const rows = res.rows as Array<{ invoice_number: string; customer_name: string; outstanding: string }>;
  const totalPaise = rows.reduce((sum, row) => sum + toPaise(Number(row.outstanding)), 0);

  return {
    supported: true,
    tool: policy.action.tool,
    affected: rows.length,
    totalAmountPaise: totalPaise,
    samples: rows.slice(0, SAMPLE_SIZE).map((row) => ({
      label: String(row.customer_name),
      detail: `${row.invoice_number} · ₹${Number(row.outstanding).toLocaleString('en-IN')}`,
    })),
    note: rows.length === 0 ? 'Aaj koi overdue invoice nahi mila — policy chalegi par kuch nahi bhejegi' : undefined,
  };
};

/** Today's absentees — used by the absence alert pack. */
const previewAbsentees = async (orgId: string, policy: AgentPolicy): Promise<DryRunPreview> => {
  const res = await db.query(
    `SELECT student_id, COUNT(*) AS absent_days
       FROM lms_daily_attendance
      WHERE org_id = $1
        AND status = 'ABSENT'
        AND attendance_date = CURRENT_DATE
      GROUP BY student_id
      LIMIT ${MAX_SCAN}`,
    [orgId]
  );

  const rows = res.rows as Array<{ student_id: string; absent_days: string }>;
  return {
    supported: true,
    tool: policy.action.tool,
    affected: rows.length,
    totalAmountPaise: 0,
    samples: rows.slice(0, SAMPLE_SIZE).map((row) => ({
      label: String(row.student_id),
      detail: 'Aaj absent',
    })),
    note: rows.length === 0 ? 'Aaj ki attendance me koi absent nahi (ya register nahi bhari)' : undefined,
  };
};

/** Consecutive absences in the last 7 days — used by the parent-call proposal. */
const previewConsecutiveAbsences = async (
  orgId: string,
  policy: AgentPolicy
): Promise<DryRunPreview> => {
  const threshold = Number(policy.condition?.value) || 3;
  const res = await db.query(
    `SELECT student_id, COUNT(*) AS absent_days
       FROM lms_daily_attendance
      WHERE org_id = $1
        AND status = 'ABSENT'
        AND attendance_date >= CURRENT_DATE - INTERVAL '7 days'
      GROUP BY student_id
     HAVING COUNT(*) >= $2
      LIMIT ${MAX_SCAN}`,
    [orgId, threshold]
  );

  const rows = res.rows as Array<{ student_id: string; absent_days: string }>;
  return {
    supported: true,
    tool: policy.action.tool,
    affected: rows.length,
    totalAmountPaise: 0,
    samples: rows.slice(0, SAMPLE_SIZE).map((row) => ({
      label: String(row.student_id),
      detail: `${row.absent_days} din absent (pichhle 7 din me)`,
    })),
  };
};

const UNSUPPORTED: DryRunPreview = {
  supported: false,
  tool: '',
  affected: 0,
  totalAmountPaise: 0,
  samples: [],
  note: 'Is tool ka dry-run abhi nahi bana — preview Phase 4 me aayega',
};

/** Dispatches to the preview handler for the policy's tool. */
export const dryRunPolicy = async (policy: AgentPolicy, orgId: string): Promise<DryRunPreview> => {
  switch (policy.action.tool) {
    case 'lms.send_fee_reminder':
    case 'books.send_invoice_reminder':
    case 'books.list_overdue_invoices':
      return previewOverdueInvoices(orgId, policy);
    case 'lms.send_absence_alert':
    case 'lms.list_absentees':
      return previewAbsentees(orgId, policy);
    case 'lms.propose_parent_call':
      return previewConsecutiveAbsences(orgId, policy);
    default:
      return { ...UNSUPPORTED, tool: policy.action.tool };
  }
};
