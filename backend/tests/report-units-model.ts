/**
 * Test helper: an in-memory model of the tables behind report units (payments,
 * system_jobs, webhook event logs). It evaluates only the predicates that appear in
 * the SQL text, so removing a predicate from the real SQL changes the result, and it
 * has real per-row locks for FOR UPDATE inside World.transaction(). The PostgreSQL
 * twin is test-report-units-pg.ts (CI only).
 */
import { randomUUID } from 'node:crypto';

export type PayTable = 'razorpay_orders' | 'zoho_payment_sessions';
export interface Pay {
  id: string; table: PayTable; user: string; status: string; refundedAt: number | null;
  used: number; total: number; at: number; product: string; amountPaise: number;
  gatewayId: string; paymentId: string | null; kind: string; planCode: string | null;
}

const rows = (r: any[]) => ({ rows: r, rowCount: r.length, command: 'X' });

/** Every predicate the unit claim may use, keyed by its exact SQL text; `kind` is the Zoho product_kind. */
const CLAIM_PREDICATES: Record<string, (x: Pay, p: unknown[]) => boolean> = {
  'user_id = $1': (x, p) => x.user === p[0],
  'product_ref = $2': (x, p) => x.product === p[1],
  "status = 'PAID'": (x) => x.status === 'PAID',
  "product_kind = 'astrology_report'": (x) => x.kind === 'astrology_report',
  'refunded_at IS NULL': (x) => x.refundedAt === null,
  'entitlement_units_used < entitlement_units_total': (x) => x.used < x.total,
};

export class World {
  pays: Pay[] = [];
  jobs = new Map<string, any>();
  media: any[] = [];
  events = { razorpay: new Map<string, any>(), zoho: new Map<string, any>() };
  rzpPayments = new Map<string, { orderId: string; gatewayOrderId: string }>();
  subscriptionWrites = 0;
  /** Payment ids each unit claim SELECT locked (FOR UPDATE), one entry per statement. */
  claimLocks: string[][] = [];
  superadmin = new Set<string>();
  owners = new Set<string>();
  clock = 1;
  private locks = new Map<string, Promise<void>>();

  addPay(table: PayTable, user: string, over: Partial<Pay> = {}): Pay {
    const p: Pay = {
      id: randomUUID(), table, user, status: 'PAID', refundedAt: null, used: 0, total: 2, at: this.clock++,
      product: 'astro_deep_report', amountPaise: 49900, gatewayId: `gw_${randomUUID().slice(0, 12)}`, paymentId: null,
      kind: 'astrology_report', planCode: null, ...over,
    };
    this.pays.push(p);
    return p;
  }

  addJob(over: Record<string, any> = {}) {
    const job = {
      id: randomUUID(), org_id: randomUUID(), job_type: 'ASTROLOGY_DEEP_REPORT', status: 'PENDING', payload: {},
      result: {}, claim_token: 'tok_' + randomUUID(), lease_expires_at: null, attempt: 1, output_sha256: null,
      entitlement_source: null, entitlement_order_id: null, entitlement_returned_at: null, error_message: null, stale: false, ...over,
    };
    this.jobs.set(job.id, job);
    return job;
  }

  /** A job as createReportJob leaves it: unit already taken from `pay`. */
  addJobHolding(pay: Pay, over: Record<string, any> = {}) {
    pay.used += 1;
    return this.addJob({
      entitlement_source: pay.table === 'razorpay_orders' ? 'razorpay' : 'zoho', entitlement_order_id: pay.id, ...over,
    });
  }

  transaction = async <T>(work: (q: (s: string, p?: unknown[]) => Promise<any>) => Promise<T>): Promise<T> => {
    const held = new Map<string, () => void>();
    try {
      return await work((s, p) => this.exec(s, p ?? [], held));
    } finally {
      for (const release of held.values()) release();
    }
  };
  query = (s: string, p: unknown[] = []) => this.exec(s, p, null);

  private async acquire(id: string, held: Map<string, () => void>) {
    if (held.has(id)) return;
    while (this.locks.has(id)) await this.locks.get(id);
    let release!: () => void;
    this.locks.set(id, new Promise<void>((r) => { release = r; }));
    held.set(id, () => { this.locks.delete(id); release(); });
  }

  /**
   * The unit claim WHERE clause, evaluated predicate by predicate from the SQL text: a row is
   * filtered only by the predicates that are present, so dropping one from ELIGIBLE in
   * entitlement.units.ts lets ineligible rows through and a test fails. An unknown predicate
   * throws, so the model never silently ignores a new filter.
   */
  private claimFilter(q: string, table: string, p: unknown[]): (x: Pay) => boolean {
    const where = /WHERE (.*) ORDER BY /.exec(q)?.[1];
    if (!where) throw new Error('unit claim without WHERE clause');
    const checks = where.split(' AND ').map((part) => {
      const check = CLAIM_PREDICATES[part.trim()];
      if (!check) throw new Error(`report-units-model does not know the unit claim predicate: ${part}`);
      return check;
    });
    return (x) => x.table === table && checks.every((c) => c(x, p));
  }

  private byGateway(table: PayTable, v: unknown) {
    return this.pays.find((x) => x.table === table && x.gatewayId === v);
  }

  private async exec(sql: string, p: unknown[], held: Map<string, () => void> | null): Promise<any> {
    const q = sql.replace(/\s+/g, ' ').trim();
    const now = this.clock++;

    // ---- entitlement pre-gate and tenant lookups
    if (q.includes('is_superadmin FROM users')) return rows([{ is_superadmin: this.superadmin.has(String(p[0])) }]);
    if (q.startsWith('SELECT user_id FROM organization_members')) return rows(this.owners.has(String(p[1])) ? [{ user_id: p[1] }] : []);
    if (q.includes('FROM organization_members')) return rows([{ id: 'm' }]);
    if (q.includes('FROM payment_products')) return rows([{ x: 1 }]);
    if (q.includes('UNION ALL') && q.includes('FROM razorpay_orders')) {
      const any = this.pays.some((x) => x.user === p[0] && x.product === p[1] && x.status === 'PAID' && x.refundedAt === null);
      return rows(any ? [{ id: 'o' }] : []);
    }
    if (q.includes('pg_advisory_xact_lock')) return rows([]);
    if (q.includes('FROM system_jobs') && q.includes('user_active')) return rows([{ user_active: '0', org_active: '0', user_hour: '0', org_hour: '0' }]);

    // ---- unit consumption
    const sel = q.match(/^SELECT id, created_at FROM (razorpay_orders|zoho_payment_sessions) /);
    if (sel) {
      if (!held || !q.endsWith('FOR UPDATE') || q.includes('SKIP LOCKED')) throw new Error('unit claim must use a blocking FOR UPDATE in a transaction');
      if (!q.includes('ORDER BY created_at ASC, id ASC')) throw new Error('unit claim must lock in a deterministic order');
      const eligible = this.claimFilter(q, sel[1], p);
      const cand = this.pays.filter(eligible).sort((a, b) => a.at - b.at);
      this.claimLocks.push(cand.map((c) => c.id));
      for (const c of cand) await this.acquire(c.id, held);
      const still = cand.filter(eligible);
      return rows(still.map((x) => ({ id: x.id, created_at: new Date(x.at) })));
    }
    let m = q.match(/^UPDATE (razorpay_orders|zoho_payment_sessions) SET entitlement_units_used = (.*?) WHERE id = \$1(.*)$/);
    if (m) {
      const pay = this.pays.find((x) => x.id === p[0]);
      if (!pay) return rows([]);
      if (m[2].startsWith('GREATEST')) { pay.used = Math.max(pay.used - 1, 0); return rows([{ id: pay.id }]); }
      const cond = m[3];
      if (cond.includes("status = 'PAID'") && pay.status !== 'PAID') return rows([]);
      if (cond.includes('refunded_at IS NULL') && pay.refundedAt !== null) return rows([]);
      if (cond.includes('entitlement_units_used < entitlement_units_total') && pay.used >= pay.total) return rows([]);
      pay.used += 1;
      return rows([{ id: pay.id }]);
    }
    if (q.startsWith('INSERT INTO system_jobs')) {
      const job = this.addJob({ org_id: p[0], job_type: p[1], entitlement_source: p[3], entitlement_order_id: p[4] });
      return rows([{ id: job.id }]);
    }

    // ---- job returns and FAILED writes
    if (q.startsWith('UPDATE system_jobs SET entitlement_returned_at = CURRENT_TIMESTAMP')) {
      const j = this.jobs.get(String(p[0]));
      if (!j) return rows([]);
      if (q.includes("status = 'FAILED'") && j.status !== 'FAILED') return rows([]);
      if (q.includes('entitlement_order_id IS NOT NULL') && !j.entitlement_order_id) return rows([]);
      if (q.includes('entitlement_returned_at IS NULL') && j.entitlement_returned_at) return rows([]);
      j.entitlement_returned_at = now;
      return rows([{ entitlement_source: j.entitlement_source, entitlement_order_id: j.entitlement_order_id }]);
    }
    if (q.startsWith('UPDATE system_jobs SET entitlement_returned_at = NULL')) {
      const j = this.jobs.get(String(p[0]));
      if (!j || !j.entitlement_returned_at) return rows([]);
      j.entitlement_returned_at = null;
      return rows([{ id: j.id }]);
    }
    if (q.startsWith('SELECT * FROM system_jobs WHERE id = $1 FOR UPDATE')) {
      const j = this.jobs.get(String(p[0]));
      return rows(j ? [{ ...j }] : []);
    }
    if (q.startsWith('UPDATE system_jobs SET status = $1, result = $2')) {
      const j = this.jobs.get(String(p[4]))!;
      Object.assign(j, { status: p[0], result: JSON.parse(String(p[1])), output_file_id: p[2], error_message: p[3], output_sha256: p[5] });
      return rows([{ ...j }]);
    }
    if (q.startsWith("UPDATE system_jobs SET status = 'FAILED', error_message = $2")) {
      const j = this.jobs.get(String(p[0]));
      if (!j || (q.includes("status = 'PENDING'") && j.status !== 'PENDING')) return rows([]);
      Object.assign(j, { status: 'FAILED', error_message: p[1] });
      return rows([{ id: j.id }]);
    }
    // Sweep (jobs.reconcile.ts): $1 floor, $2 Cloud Tasks types, $3 orphan minutes; `stale` stands for the lease/age test.
    const sweepable = (j: any) => j.status === 'PENDING' && j.stale && (p[1] as string[]).includes(j.job_type);
    if (q.startsWith("SELECT id, claim_token FROM system_jobs WHERE status = 'PENDING'")) {
      const skip = new Set<string>((p[3] as string[] | undefined) ?? []);
      const limit = Number(/LIMIT (\d+)/.exec(q)?.[1] ?? Infinity);
      return rows([...this.jobs.values()].filter((j) => sweepable(j) && !skip.has(j.id)).slice(0, limit).map((j) => ({ id: j.id, claim_token: j.claim_token })));
    }
    if (q.startsWith("UPDATE system_jobs SET status = 'FAILED', error_message = 'Job did not complete")) {
      if (!q.includes('WHERE id = $4 AND claim_token IS NOT DISTINCT FROM $5')) throw new Error('the sweep must fail one job per statement, fenced by its token');
      const j = this.jobs.get(String(p[3]));
      if (!j || !sweepable(j) || j.claim_token !== p[4]) return rows([]);
      Object.assign(j, { status: 'FAILED', claim_token: null, attempt: j.attempt + 1 });
      return rows([{ id: j.id }]);
    }
    if (q.startsWith('INSERT INTO media_files')) {
      const id = randomUUID();
      this.media.push({ id });
      return rows([{ id }]);
    }

    // ---- webhook event logs
    const ev = q.match(/^INSERT INTO (razorpay|zoho)_webhook_events/);
    if (ev) {
      const log = this.events[ev[1] as 'razorpay' | 'zoho'];
      if (log.has(String(p[0]))) return rows([]);
      log.set(String(p[0]), { processed: false, error: null });
      return rows([{ id: randomUUID() }]);
    }
    const evSel = q.match(/^SELECT processed, error FROM (razorpay|zoho)_webhook_events/);
    if (evSel) return rows([this.events[evSel[1] as 'razorpay' | 'zoho'].get(String(p[0]))].filter(Boolean));
    const evUpd = q.match(/^UPDATE (razorpay|zoho)_webhook_events SET (processed|error)/);
    if (evUpd) {
      const e = this.events[evUpd[1] as 'razorpay' | 'zoho'].get(String(p[0]));
      if (e && evUpd[2] === 'processed') e.processed = true;
      if (e && evUpd[2] === 'error') e.error = p[1];
      return rows([]);
    }

    // ---- razorpay orders and payments
    if (q.startsWith('SELECT id, amount_paise, currency FROM razorpay_orders WHERE razorpay_order_id')) {
      const o = this.byGateway('razorpay_orders', p[0]);
      return rows(o ? [{ id: o.id, amount_paise: o.amountPaise, currency: 'INR' }] : []);
    }
    if (q.startsWith('SELECT id, amount_paise FROM razorpay_orders WHERE razorpay_order_id')) {
      const o = this.byGateway('razorpay_orders', p[0]);
      return rows(o ? [{ id: o.id, amount_paise: o.amountPaise }] : []);
    }
    if (q.startsWith('INSERT INTO razorpay_payments')) {
      this.rzpPayments.set(String(p[1]), { orderId: String(p[0]), gatewayOrderId: String(p[2]) });
      return rows([]);
    }
    if (q.startsWith('SELECT razorpay_order_id FROM razorpay_payments')) {
      const k = this.rzpPayments.get(String(p[0]));
      return rows(k ? [{ razorpay_order_id: k.gatewayOrderId }] : []);
    }
    // ---- zoho sessions
    if (q.startsWith('SELECT id, amount_paise, currency, status FROM zoho_payment_sessions WHERE zoho_session_id')) {
      const s = this.byGateway('zoho_payment_sessions', p[0]);
      return rows(s ? [{ id: s.id, amount_paise: s.amountPaise, currency: 'INR', status: s.status }] : []);
    }
    if (q.startsWith('SELECT z.*')) {
      const s = this.pays.find((x) => x.id === p[0]);
      return rows(s ? [{ id: s.id, user_id: s.user, product_kind: s.kind, plan_code: s.planCode, product_ref: s.product, amount_paise: s.amountPaise, currency: 'INR', zoho_session_id: s.gatewayId }] : []);
    }
    if (q.startsWith('SELECT id, amount_paise FROM zoho_payment_sessions WHERE (zoho_session_id')) {
      const s = this.pays.find((x) => x.table === 'zoho_payment_sessions' && ((p[0] && x.gatewayId === p[0]) || (p[1] && x.paymentId === p[1])));
      return rows(s ? [{ id: s.id, amount_paise: s.amountPaise }] : []);
    }
    if (q.startsWith('INSERT INTO razorpay_subscriptions')) { this.subscriptionWrites += 1; return rows([]); }

    // ---- status writes shared by both gateways
    m = q.match(/^UPDATE (razorpay_orders|zoho_payment_sessions) SET status = '(PAID|REFUNDED|FAILED)'(.*)$/);
    if (m) {
      const byId = q.includes('WHERE id = $1');
      const pay = byId ? this.pays.find((x) => x.id === p[0]) : this.byGateway(m[1] as PayTable, p[0]);
      if (!pay) return rows([]);
      const rest = m[3];
      if (m[2] === 'REFUNDED') {
        pay.status = 'REFUNDED';
        if (rest.includes('COALESCE(refunded_at')) pay.refundedAt = pay.refundedAt ?? now;
        return rows([{ id: pay.id }]);
      }
      const guard = rest.match(/status (NOT IN \('PAID', 'REFUNDED'\)|<> 'PAID'|<> 'REFUNDED')/);
      if (guard) {
        const blocked = guard[1].startsWith('NOT IN') ? ['PAID', 'REFUNDED'] : [guard[1].includes("'PAID'") ? 'PAID' : 'REFUNDED'];
        if (blocked.includes(pay.status)) return rows([]);
      }
      pay.status = m[2];
      if (m[2] === 'PAID' && p[1] && !pay.paymentId) pay.paymentId = String(p[1]);
      return rows([{ id: pay.id }]);
    }
    return rows([]);
  }
}
