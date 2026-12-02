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

    const idKey = this.getIdKey(tableName, record);
    const primaryId = record[idKey] || record.id || `rec_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    record[idKey] = primaryId;
    if (!record.id) record.id = primaryId;

    if (sql.toUpperCase().includes('ON CONFLICT')) {
      const conflict = this.findConflictRecord(tableName, record);
      if (conflict) {
        Object.assign(conflict, record);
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
    if (sql.toUpperCase().includes('JOIN LMS_COURSES')) {
      const ct = this.getTable('lms_courses');
      allRows = allRows.map((r) => { const c = ct.get(String(r.course_id)); return { ...r, course_title: c?.title, thumbnail_url: c?.thumbnail_url, instructor_name: c?.instructor_name, total_lessons_count: c?.total_lessons_count || 0 }; });
    }
    if (sql.toUpperCase().includes('JOIN SUBSCRIPTION_PLANS')) {
      const pt = this.getTable('subscription_plans');
      allRows = allRows.map((r) => { const p = pt.get(String(r.plan_id)); return { ...r, plan_name: p?.name, plan_slug: p?.slug, module_scope: p?.module_scope || 'ALL_IN_ONE', features: p?.features, plan_features: p?.features, max_students: p?.max_students, max_courses: p?.max_courses, max_users: p?.max_users, max_storage_mb: p?.max_storage_mb }; });
    }

    const filtered = allRows.filter((r) => {
      if (sql.includes('is_deleted = FALSE') && r.is_deleted === true) return false;
      if (sql.includes('is_used = FALSE') && r.is_used === true) return false;
      if ((sql.includes('is_active = TRUE') && r.is_active === false) || (sql.includes('is_public = TRUE') && r.is_public === false) || (sql.includes('price_monthly = 0') && Number(r.price_monthly) !== 0)) return false;
      for (let i = 0; i < params.length; i++) {
        const p = params[i];
        const pIdx = i + 1;
        if (sql.includes(`LIMIT $${pIdx}`) || sql.includes(`OFFSET $${pIdx}`)) continue;
        if (typeof p === 'string' || typeof p === 'number' || typeof p === 'boolean') {
          const vals = Object.values(r);
          const hasMatch = vals.some((v) => v === p || String(v) === String(p)) || (sql.toUpperCase().includes("OR MODULE_SCOPE = 'ALL_IN_ONE'") && r.module_scope === 'ALL_IN_ONE');
          if (!hasMatch) return false;
        }
      }
      return true;
    });

    if (sql.toUpperCase().includes('COUNT(*)')) return { rows: [{ count: filtered.length }], rowCount: 1, command: 'SELECT' };
    return { rows: filtered, rowCount: filtered.length, command: 'SELECT' };
  }

  private handleUpdate(sql: string, params: any[]): MockQueryResult {
    const match = sql.match(/UPDATE\s+(\w+)/i);
    if (!match) return { rows: [], rowCount: 0, command: 'UPDATE' };

    const tableName = match[1].toLowerCase();
    const table = this.getTable(tableName);
    const rows = Array.from(table.values());
    const upper = sql.toUpperCase();

    const target = rows.find((r) => params.some((p) => p !== null && p !== undefined && Object.values(r).some((v) => v === p || String(v) === String(p))));
    if (!target) return { rows: [], rowCount: 0, command: 'UPDATE' };

    if (tableName === 'subscription_plans') {
      if (params[0]) target.name = params[0];
      if (params[1]) target.description = params[1];
      if (params[2] !== null && params[2] !== undefined) target.price_monthly = Number(params[2]);
      if (params[3] !== null && params[3] !== undefined) target.price_yearly = Number(params[3]);
      if (params[6]) { try { target.features = typeof params[6] === 'string' ? JSON.parse(params[6]) : params[6]; } catch {} }
      if (upper.includes('IS_ACTIVE = FALSE') || params[7] === false) target.is_active = false;
    }

    if (upper.includes('IS_DELETED = TRUE')) { target.is_deleted = true; target.deleted_at = new Date().toISOString(); }
    if (upper.includes('IS_TWO_FACTOR_ENABLED = TRUE')) target.is_two_factor_enabled = true;
    if (upper.includes('IS_TWO_FACTOR_ENABLED = FALSE')) target.is_two_factor_enabled = false;
    if (upper.includes('IS_USED = TRUE')) target.is_used = true;
    if (upper.includes("STATUS = 'RESOLVED'")) { target.status = 'resolved'; target.is_resolved = true; }
    if (upper.includes("STATUS = 'COMPLETED'")) { target.status = 'completed'; target.actual_end = new Date().toISOString(); }
    if (upper.includes('LAST_ACTIVE_AT = CURRENT_TIMESTAMP - INTERVAL')) {
      target.last_active_at = new Date(Date.now() - 3 * 3600 * 1000).toISOString();
      target.expires_at = new Date(Date.now() - 3600 * 1000).toISOString();
    } else if (upper.includes('LAST_ACTIVE_AT = CURRENT_TIMESTAMP')) {
      target.last_active_at = new Date().toISOString();
      target.expires_at = new Date(Date.now() + 2 * 3600 * 1000).toISOString();
    }
    if (upper.includes('IS_HAND_RAISED = $1')) target.is_hand_raised = Boolean(params[0]);
    if (upper.includes('CAN_DRAW = $1')) target.can_draw = Boolean(params[0]);
    if (upper.includes('WHITEBOARD_STATE = $1')) {
      try { target.whiteboard_state = typeof params[0] === 'string' ? JSON.parse(params[0]) : params[0]; } catch { target.whiteboard_state = params[0]; }
      target.whiteboard_updated_at = new Date().toISOString();
    }
    if (upper.includes('TOTAL_LESSONS_COUNT + 1')) target.total_lessons_count = (target.total_lessons_count || 0) + 1;
    if (upper.includes('ENROLLMENT_COUNT + 1')) target.enrollment_count = (target.enrollment_count || 0) + 1;
    if (upper.includes('ANSWERS_COUNT + 1')) target.answers_count = (target.answers_count || 0) + 1;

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
      const isMatch = params.every((p) => Object.values(r).some((v) => v === p || String(v) === String(p)));
      if (isMatch) {
        table.delete(key);
        return { rows: [{ id: r.id, course_id: r.course_id || r.id, user_id: r.user_id || r.id }], rowCount: 1, command: 'DELETE' };
      }
    }
    return { rows: [], rowCount: 0, command: 'DELETE' };
  }

  private getIdKey(table: string, rec: Record<string, any>): string {
    const keys = ['attendance_id', 'course_id', 'module_id', 'lesson_id', 'student_id', 'enrollment_id', 'session_id', 'poll_id', 'doubt_id', 'answer_id', 'quiz_id', 'question_id', 'note_id', 'path_id'];
    for (const k of keys) {
      if (rec[k] || table.includes(k.replace('_id', ''))) return k;
    }
    return 'id';
  }

  private findConflictRecord(tableName: string, record: Record<string, any>): any | null {
    const table = this.getTable(tableName);
    for (const r of table.values()) {
      if ((tableName === 'users' && r.email === record.email) ||
          (tableName === 'organization_members' && r.org_id === record.org_id && r.user_id === record.user_id) ||
          (tableName === 'lms_student_profiles' && r.student_id === record.student_id) ||
          (tableName === 'lms_enrollments' && r.student_id === record.student_id && r.course_id === record.course_id) ||
          (tableName === 'lms_lesson_progress' && r.student_id === record.student_id && r.lesson_id === record.lesson_id) ||
          (tableName === 'organization_subscriptions' && r.org_id === record.org_id) ||
          (tableName === 'organization_smtp_settings' && r.org_id === record.org_id) ||
          (tableName === 'lms_live_attendees' && r.session_id === record.session_id && r.student_id === record.student_id)) {
        return r;
      }
    }
    return null;
  }
}
