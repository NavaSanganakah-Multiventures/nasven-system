/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * In-Memory Mock Database Store for Offline & Sandboxed Dev Environments
 * Provides zero-external-network execution of all core SQL queries.
 */

interface MockQueryResult {
  rows: any[];
  rowCount: number;
  command: string;
}

import { seedMockDatabase } from './mock-seeds';
import { applyLoginAttemptUpsert, applyOtpAttemptClaim, claimRowByDigest } from './mock-auth';
import { findConflictRecord, isDoNothing, parseConflictTarget, projectCountRows, rowMatchesParam } from './mock-store-sql';

export class MockDatabaseStore {
  private static instance: MockDatabaseStore;
  private tables: Map<string, Map<string, any>> = new Map();

  private constructor() {
    this.seedDefaults();
  }

  public static getInstance(): MockDatabaseStore {
    if (!MockDatabaseStore.instance) MockDatabaseStore.instance = new MockDatabaseStore();
    return MockDatabaseStore.instance;
  }

  private seedDefaults() {
    seedMockDatabase((name) => this.getTable(name));
  }

  public getTable(name: string): Map<string, any> {
    const norm = name.toLowerCase().trim();
    if (!this.tables.has(norm)) this.tables.set(norm, new Map());
    return this.tables.get(norm)!;
  }

  public execute(sql: string, params: any[] = []): MockQueryResult {
    const cleanSql = sql.trim().replace(/\s+/g, ' ');
    const upper = cleanSql.toUpperCase();

    if (upper === 'BEGIN' || upper === 'COMMIT' || upper === 'ROLLBACK') return { rows: [], rowCount: 0, command: upper };
    if (upper.startsWith('CREATE TABLE')) return { rows: [], rowCount: 0, command: 'CREATE' };
    if (upper.includes('SELECT 1')) return { rows: [{ ping: 1 }], rowCount: 1, command: 'SELECT' };
    if (upper.startsWith('INSERT INTO')) return this.handleInsert(cleanSql, params);
    if (upper.startsWith('SELECT')) return this.handleSelect(cleanSql, params);
    if (upper.startsWith('UPDATE')) return this.handleUpdate(cleanSql, params);
    if (upper.startsWith('DELETE')) return this.handleDelete(cleanSql, params);

    return { rows: [], rowCount: 0, command: 'OK' };
  }

  private handleInsert(sql: string, params: any[]): MockQueryResult {
    const match = sql.match(/INSERT\s+INTO\s+(\w+)\s*\(([^)]+)\)\s*VALUES\s*\(([^)]+)\)/i);
    if (!match) return { rows: [], rowCount: 0, command: 'INSERT' };

    const tableName = match[1].toLowerCase();
    const cols = match[2].split(',').map((c) => c.trim().toLowerCase());
    const valPlaceholders = match[3].split(',').map((v) => v.trim());
    const table = this.getTable(tableName);

    const record: Record<string, any> = {
      is_used: false,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    let pIdx = 0;
    for (let i = 0; i < cols.length; i++) {
      const col = cols[i];
      const ph = valPlaceholders[i] || '';
      if (ph.includes('$')) {
        let val = params[pIdx++];
        if (typeof val === 'string' && (val.startsWith('{') || val.startsWith('['))) {
          try { val = JSON.parse(val); } catch { /* ignore */ }
        }
        record[col] = val;
      } else if (ph.toUpperCase().includes('TRUE')) {
        record[col] = true;
      } else if (ph.toUpperCase().includes('FALSE')) {
        record[col] = false;
      } else if (ph.toUpperCase().includes('CURRENT_TIMESTAMP')) {
        record[col] = new Date().toISOString();
      } else {
        record[col] = ph.replace(/['":]/g, '').trim();
      }
    }

    const primaryId = record.id || `rec_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    record.id = primaryId;

    // Durable login lockout is a Postgres upsert; mirror the same window and
    // lock rules here so dev/mock runs still cap failed logins.
    if (tableName === 'login_attempts') return applyLoginAttemptUpsert(table, params);

    if (sql.toUpperCase().includes('ON CONFLICT')) {
      const conflict = findConflictRecord(table, tableName, record, parseConflictTarget(sql));
      if (conflict) {
        // DO NOTHING ... RETURNING yields no rows in PostgreSQL. DO UPDATE
        // keeps the existing primary key and applies the new column values.
        if (isDoNothing(sql)) return { rows: [], rowCount: 0, command: 'INSERT' };
        const patch = { ...record };
        delete patch.id;
        delete patch.created_at;
        Object.assign(conflict, patch);
        conflict.updated_at = new Date().toISOString();
        return { rows: [conflict], rowCount: 1, command: 'INSERT' };
      }
    }

    table.set(String(primaryId), record);
    return { rows: [record], rowCount: 1, command: 'INSERT' };
  }

  private handleSelect(sql: string, params: any[]): MockQueryResult {
    const fromMatch = sql.match(/FROM\s+(\w+)(?:\s+(\w+))?/i);
    if (!fromMatch) return { rows: [], rowCount: 0, command: 'SELECT' };

    const tableName = fromMatch[1].toLowerCase();
    const table = this.getTable(tableName);
    let allRows = Array.from(table.values());

    if (sql.toUpperCase().includes('JOIN USERS')) {
      const usersTable = this.getTable('users');
      allRows = allRows.map((r) => {
        const u = usersTable.get(String(r.user_id || r.student_id));
        return { ...r, email: u?.email, full_name: u?.full_name, phone: u?.phone };
      });
    }
    if (sql.toUpperCase().includes('JOIN SUBSCRIPTION_PLANS')) {
      const pt = this.getTable('subscription_plans');
      allRows = allRows.map((r) => { const p = pt.get(String(r.plan_id)); return { ...r, plan_name: p?.name, plan_slug: p?.slug, module_scope: p?.module_scope || 'ALL_IN_ONE', features: p?.features, plan_features: p?.features, max_students: p?.max_students, max_courses: p?.max_courses, max_users: p?.max_users, max_storage_mb: p?.max_storage_mb }; });
    }

    const filtered = allRows.filter((r) => {
      if (sql.includes('is_deleted = FALSE') && r.is_deleted === true) return false;
      if (sql.includes('is_used = FALSE') && r.is_used === true) return false;
      if (!/\sOR\s/i.test(sql.replace(/\([^()]*\)/g, ' ')) && ((sql.includes('is_active = TRUE') && r.is_active === false) || (sql.includes('is_public = TRUE') && r.is_public === false))) return false;
      for (let i = 0; i < params.length; i++) {
        const p = params[i];
        const pIdx = i + 1;
        if (sql.includes(`LIMIT $${pIdx}`) || sql.includes(`OFFSET $${pIdx}`)) continue;
        if (typeof p === 'string' || typeof p === 'number' || typeof p === 'boolean') {
          const hasMatch = rowMatchesParam(sql, pIdx, p, r) || (sql.toUpperCase().includes("OR MODULE_SCOPE = 'ALL_IN_ONE'") && r.module_scope === 'ALL_IN_ONE');
          if (!hasMatch) return false;
        }
      }
      return true;
    });

    const countRows = projectCountRows(sql, filtered);
    if (countRows) return { rows: countRows, rowCount: countRows.length, command: 'SELECT' };
    return { rows: filtered, rowCount: filtered.length, command: 'SELECT' };
  }

  private handleUpdate(sql: string, params: any[]): MockQueryResult {
    const match = sql.match(/UPDATE\s+(\w+)/i);
    if (!match) return { rows: [], rowCount: 0, command: 'UPDATE' };

    const tableName = match[1].toLowerCase();
    const table = this.getTable(tableName);
    const rows = Array.from(table.values());
    const upper = sql.toUpperCase();

    // OTP attempt claim (newest live code) & OAuth atomic code claim.
    if (tableName === 'user_otps' && upper.includes('ATTEMPTS')) {
      const candidates = rows.filter(
        (r) => String(r.identifier) === String(params[0]) && (params[2] === undefined || String(r.purpose) === String(params[2])) && r.is_used !== true
      );
      const target = candidates[candidates.length - 1];
      return target ? applyOtpAttemptClaim(target, params) : { rows: [], rowCount: 0, command: 'UPDATE' };
    }
    if (tableName === 'oauth_authorization_codes' && upper.includes('CONSUMED_AT IS NULL')) {
      return claimRowByDigest(rows, String(params[0] ?? ''));
    }

    // Prefer an exact id match (any param equal to the row id); the loose
    // any-value match below is the legacy fallback for bespoke updates.
    let target = rows.find((r) => params.some((p) => p !== null && p !== undefined && (r.id === p || String(r.id) === String(p))));
    if (!target) {
      target = rows.find((r) => params.some((p) => p !== null && p !== undefined && Object.values(r).some((v) => v === p || String(v) === String(p))));
    }
    if (!target) return { rows: [], rowCount: 0, command: 'UPDATE' };

    if (tableName === 'subscription_plans') {
      if (params[0]) target.name = params[0];
      if (params[1]) target.description = params[1];
      if (params[2] !== null && params[2] !== undefined) target.price_monthly = Number(params[2]);
      if (params[3] !== null && params[3] !== undefined) target.price_yearly = Number(params[3]);
      if (params[6]) { try { target.features = typeof params[6] === 'string' ? JSON.parse(params[6]) : params[6]; } catch {} }
      if (upper.includes('IS_ACTIVE = FALSE') || params[7] === false) target.is_active = false;
    }
    if (tableName === 'astrology_api_keys') {
      if (upper.includes('API_KEY_HASH = $2')) target.api_key_hash = params[1];
      if (upper.includes('API_KEY_LAST4 = $3')) target.api_key_last4 = params[2];
      if (upper.includes('PLAN_TYPE = $2')) target.plan_type = params[1];
    }
    if (upper.includes('IS_DELETED = TRUE')) { target.is_deleted = true; target.deleted_at = new Date().toISOString(); }
    if (upper.includes('IS_SUPERADMIN = TRUE')) target.is_superadmin = true;
    if (upper.includes('IS_ACTIVE = FALSE')) target.is_active = false;
    if (upper.includes('CONSUMED_AT = CURRENT_TIMESTAMP')) target.consumed_at = new Date().toISOString();
    if (upper.includes('IS_VERIFIED = TRUE')) target.is_verified = true;
    if (upper.includes('IS_TWO_FACTOR_ENABLED = TRUE')) target.is_two_factor_enabled = true;
    if (upper.includes('IS_TWO_FACTOR_ENABLED = FALSE')) target.is_two_factor_enabled = false;
    if (upper.includes('IS_USED = TRUE')) target.is_used = true;
    if (upper.includes("STATUS = 'RESOLVED'")) { target.status = 'resolved'; target.is_resolved = true; }
    if (upper.includes('LAST_ACTIVE_AT = CURRENT_TIMESTAMP - INTERVAL')) {
      target.last_active_at = new Date(Date.now() - 3 * 3600 * 1000).toISOString();
      target.expires_at = new Date(Date.now() - 3600 * 1000).toISOString();
    } else if (upper.includes('LAST_ACTIVE_AT = CURRENT_TIMESTAMP')) {
      target.last_active_at = new Date().toISOString();
      target.expires_at = new Date(Date.now() + 2 * 3600 * 1000).toISOString();
    }

    // Generic `col = $n` assignments from the SET clause (common update
    // shape for tables without a bespoke handler above).
    const setMatch = sql.match(/\bSET\b([\s\S]*?)\bWHERE\b/i);
    if (setMatch) {
      for (const m of setMatch[1].matchAll(/(\w+)\s*=\s*\$(\d+)/g)) {
        const val = params[Number(m[2]) - 1];
        if (val !== undefined) (target as any)[m[1].toLowerCase()] = val;
      }
    }

    for (let i = 0; i < params.length; i++) {
      const p = params[i];
      if (upper.includes(`PASSWORD_HASH = $${i + 1}`)) target.password_hash = p;
      if (upper.includes(`TWO_FACTOR_METHOD = $${i + 1}`)) target.two_factor_method = p;
      if (typeof p === 'string' && (p.startsWith('{') || p.startsWith('['))) {
        try { target.terminology_config = JSON.parse(p); } catch { /* ignore */ }
      }
    }

    target.updated_at = new Date().toISOString();
    return { rows: [target], rowCount: 1, command: 'UPDATE' };
  }

  private handleDelete(sql: string, params: any[]): MockQueryResult {
    const match = sql.match(/DELETE\s+FROM\s+(\w+)/i);
    if (!match) return { rows: [], rowCount: 0, command: 'DELETE' };

    const table = this.getTable(match[1].toLowerCase());
    for (const [key, r] of table.entries()) {
      const isMatch = params.every((p, i) => rowMatchesParam(sql, i + 1, p, r));
      if (isMatch) {
        table.delete(key);
        return { rows: [{ id: r.id, user_id: r.user_id || r.id }], rowCount: 1, command: 'DELETE' };
      }
    }
    return { rows: [], rowCount: 0, command: 'DELETE' };
  }
}
